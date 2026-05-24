import type { WebSocket } from "@fastify/websocket";
import type {
  ClientMessage,
  PersonaId,
  ServerMessage,
  WeaknessReport,
} from "@debate/shared-types";
import { PERSONAS, PERSONA_ORDER } from "@debate/personas";
import { DeepgramStream } from "@debate/stt-client";
import { SilkClient } from "@debate/tts-client";
import { prisma } from "@debate/db";
import { env } from "./env.js";
import { streamPersonaResponse, type TranscriptEntry } from "./llm.js";
import { generateReport } from "./analysis.js";

function stripSilkTags(text: string): string {
  return text
    .replace(
      /<\/?(laugh|laugh_harder|sigh|chuckle|gasp|angry|excited|whisper|cry|scream|sing|snort|exhale|gulp|giggle|sarcastic|curious)>/g,
      "",
    )
    .trim();
}

const log = {
  info: (msg: string, data?: object) => {
    const dataStr = data ? " | " + Object.entries(data).map(([k,v]) => `${k}: ${v}`).join(" | ") : "";
    console.log(`\n[${new Date().toISOString()}] ✅ ${msg}${dataStr}`);
  },
  error: (msg: string, data?: object) => {
    const dataStr = data ? " | " + Object.entries(data).map(([k,v]) => `${k}: ${v}`).join(" | ") : "";
    console.error(`\n[${new Date().toISOString()}] ❌ ${msg}${dataStr}`);
  },
  divider: (label: string) => {
    console.log(`\n${"─".repeat(50)}\n  ${label}\n${"─".repeat(50)}`);
  },
};

export class SessionOrchestrator {
  private ws: WebSocket;
  private sessionId: string | null = null;
  private topic = "";
  private userPosition = "";
  private history: TranscriptEntry[] = [];
  private turnIndex = 0;
  private userBuffer = "";
  private partialBuffer = "";
  private deepgram: DeepgramStream | null = null;
  private dgReady = false;
  private dgTearingDown = false;
  private dgKeepaliveTimer: ReturnType<typeof setInterval> | null = null;
  private chunkCount = 0;
  private silk = new SilkClient({
    apiKey: env.SILK_API_KEY,
    baseUrl: env.SILK_API_BASE,
  });
  private processing = false;
  private interrupted = false;
  private pendingResponses: Partial<Record<PersonaId, string>> = {};
  private currentReplying: PersonaId | null = null;
  private pendingSttReplyTarget: PersonaId | null | undefined = undefined;

  constructor(ws: WebSocket) {
    this.ws = ws;
    log.divider("NEW CONNECTION");
    log.info("WS opened");
  }

  private send(msg: ServerMessage): void {
    if (this.ws.readyState === this.ws.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  async handleMessage(raw: string): Promise<void> {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      this.send({ type: "error", message: "Invalid JSON message" });
      return;
    }

    switch (msg.type) {
      case "start_session":
        log.divider("SESSION START");
        log.info("Topic", { topic: msg.topic });
        log.info("Position", { userPosition: msg.userPosition });
        await this.startSession(msg.topic, msg.userPosition);
        break;
      case "audio_chunk":
        this.handleAudioChunk(msg.data);
        break;
      case "user_turn_end":
        await this.handleUserTurnEnd();
        break;
      case "request_persona_audio":
        await this.streamPersonaAudioOnDemand(msg.persona);
        break;
      case "answer_persona":
        this.currentReplying = msg.persona;
        this.pendingSttReplyTarget = msg.persona;
        this.userBuffer = "";
        this.partialBuffer = "";
        await this.reinitDeepgram();
        log.info("User replying to persona", { persona: msg.persona });
        break;
      case "answer_all":
        this.currentReplying = null;
        this.pendingSttReplyTarget = null;
        this.userBuffer = "";
        this.partialBuffer = "";
        await this.reinitDeepgram();
        log.info("User replying to all");
        break;
      case "interrupt":
        this.interrupted = true;
        break;
      case "end_session":
        await this.endSession();
        break;
    }
  }

  private async startSession(topic: string, userPosition: string): Promise<void> {
    try {
      this.topic = topic;
      this.userPosition = userPosition;
      const session = await prisma.debateSession.create({
        data: { topic, userPosition },
      });
      this.sessionId = session.id;
      log.info("DB session created", { sessionId: session.id });
      this.turnIndex = 1;
      this.history.push({ speaker: "User", text: userPosition });
      await prisma.debateTurn.create({
        data: {
          sessionId: session.id,
          turnIndex: 0,
          speaker: "User",
          text: userPosition,
          endedAt: new Date(),
        },
      });
      this.initDeepgram();
      this.send({ type: "session_started", sessionId: session.id });
    } catch (err: unknown) {
      log.error("Error", { message: err instanceof Error ? err.message : String(err) });
      this.send({
        type: "error",
        message: "Failed to start session: " + (err instanceof Error ? err.message : String(err))
      });
    }
  }

  private clearDeepgramKeepalive(): void {
    if (this.dgKeepaliveTimer !== null) {
      clearInterval(this.dgKeepaliveTimer);
      this.dgKeepaliveTimer = null;
    }
  }

  private initDeepgram(): void {
    this.clearDeepgramKeepalive();
    this.dgReady = false;
    this.deepgram?.finish();
    this.deepgram = new DeepgramStream(
      {
        apiKey: env.DEEPGRAM_API_KEY,
        baseUrl: env.DEEPGRAM_WS_BASE,
        model: env.DEEPGRAM_MODEL,
        language: "en-US",
        sampleRate: 16000,
        encoding: "linear16",
        channels: 1,
        interimResults: true,
        punctuate: true,
        smartFormat: true,
        endpointingMs: 800,
        utteranceEndMs: 2000,
      },
      {
        onOpen: () => {
          this.dgReady = true;
          log.info("Deepgram STT ready — mic live");
          this.dgKeepaliveTimer = setInterval(() => {
            this.deepgram?.keepAlive();
          }, 5000);
          this.send({
            type: "stt_ready",
            replyTarget: this.pendingSttReplyTarget ?? null,
          });
          this.pendingSttReplyTarget = undefined;
        },
        onPartial: (text) => {
          this.partialBuffer = text;
          this.send({ type: "stt_partial", text });
        },
        onFinal: (text) => {
          this.userBuffer += (this.userBuffer ? " " : "") + text;
          this.partialBuffer = "";
          log.info("STT final segment", { text });
          this.send({ type: "stt_final", text });
        },
        onError: (err) => {
          if (this.dgTearingDown) return;
          const message = err instanceof Error ? err.message : String(err);
          log.error("Deepgram error", { message });
          this.send({ type: "error", message: `Speech recognition error: ${message}` });
        },
        onClose: () => {
          if (this.dgTearingDown) return;
          log.info("Deepgram connection closed");
          this.dgReady = false;
          this.clearDeepgramKeepalive();
        },
      },
    );
    log.info("Deepgram STT initialized", { model: env.DEEPGRAM_MODEL });
  }

  private async reinitDeepgram(): Promise<void> {
    this.dgTearingDown = true;
    this.clearDeepgramKeepalive();
    this.dgReady = false;
    if (this.deepgram) {
      this.deepgram.finish();
      this.deepgram = null;
    }
    await new Promise<void>((r) => setTimeout(r, 300));
    this.dgTearingDown = false;
    this.initDeepgram();
  }

  private handleAudioChunk(base64: string): void {
    this.chunkCount++;
    if (this.chunkCount % 50 === 0) {
      log.info("Mic audio streaming", { chunks: this.chunkCount });
    }
    if (!this.deepgram || !this.dgReady) return;
    const buf = Buffer.from(base64, "base64");
    this.deepgram.sendAudio(buf);
  }

  private async handleUserTurnEnd(): Promise<void> {
    if (!this.sessionId || this.processing) return;

    this.deepgram?.finalize();
    await new Promise<void>((r) => setTimeout(r, 400));

    const text = (this.userBuffer.trim() || this.partialBuffer.trim());
    this.userBuffer = "";
    this.partialBuffer = "";

    if (!text) {
      log.error("No transcript captured");
      this.send({ type: "error", message: "No speech detected. Try again." });
      return;
    }

    log.divider("USER SPOKE");
    log.info("Transcript captured", { text });

    this.processing = true;
    this.interrupted = false;
    try {
      await this.runPersonaRound(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error("Error", { message });
      this.send({ type: "error", message });
    } finally {
      this.processing = false;
      this.interrupted = false;
    }
  }

  private async fetchPersonaResponse(
    personaId: PersonaId,
  ): Promise<{ personaId: PersonaId; text: string }> {
    log.divider(`PERSONA: ${personaId.toUpperCase()}`);
    log.info("Claude reasoning...");
    this.send({ type: "persona_thinking", personaId });

    let fullText = "";
    for await (const delta of streamPersonaResponse({
      persona: personaId,
      topic: this.topic,
      userPosition: this.userPosition,
      history: this.history,
      replyTarget: this.currentReplying,
    })) {
      if (this.interrupted) break;
      fullText += delta;
      this.send({ type: "persona_text_chunk", personaId, text: delta });
    }

    fullText = fullText.trim();
    if (fullText) {
      const displayText = stripSilkTags(fullText);
      log.info("Claude response ready", {
        chars: fullText.length,
        preview: displayText.slice(0, 80),
      });
      this.send({ type: "persona_text_done", personaId, text: displayText });
    }

    return { personaId, text: fullText };
  }

  private async runPersonaRound(userText: string): Promise<void> {
    this.history.push({ speaker: "User", text: userText });
    if (this.sessionId) {
      await prisma.debateTurn.create({
        data: {
          sessionId: this.sessionId,
          turnIndex: this.turnIndex,
          speaker: "User",
          text: userText,
          endedAt: new Date(),
        },
      });
      this.turnIndex++;
    }

    const targets = this.currentReplying
      ? [this.currentReplying]
      : [...PERSONA_ORDER];

    log.divider(
      this.currentReplying
        ? `1-ON-1 LLM — ${this.currentReplying.toUpperCase()}`
        : "PARALLEL LLM ROUND",
    );
    const results = await Promise.all(
      targets.map((personaId) => this.fetchPersonaResponse(personaId)),
    );

    const responses: Record<PersonaId, string> = {
      professor: "",
      street_fighter: "",
      empath: "",
    };
    this.pendingResponses = {};

    for (const { personaId, text } of results) {
      const displayText = stripSilkTags(text);
      responses[personaId] = displayText;
      if (text) {
        this.pendingResponses[personaId] = text;
        this.history.push({ speaker: PERSONAS[personaId].name, text: displayText });
        if (this.sessionId) {
          await prisma.debateTurn.create({
            data: {
              sessionId: this.sessionId,
              turnIndex: this.turnIndex,
              speaker: PERSONAS[personaId].name,
              text: displayText,
              endedAt: new Date(),
            },
          });
          this.turnIndex++;
        }
      }
    }

    this.send({
      type: "personas_ready",
      responses,
      replyTarget: this.currentReplying,
    });
    log.divider("PERSONAS READY");
    log.info("Waiting for on-demand audio requests");
  }

  private async streamPersonaAudioOnDemand(personaId: PersonaId): Promise<void> {
    const text = this.pendingResponses[personaId];
    if (!text) {
      this.send({ type: "error", message: "No audio available for this persona" });
      return;
    }

    const persona = PERSONAS[personaId];
    log.info("Silk TTS streaming audio...", { persona: personaId });

    try {
      for await (const pcmChunk of this.silk.streamSpeech({
        text,
        voice: persona.silk,
      })) {
        if (this.interrupted) return;
        this.send({
          type: "persona_audio_chunk",
          personaId,
          data: pcmChunk.toString("base64"),
        });
      }
      log.info("Audio sent to client");
      this.send({ type: "persona_audio_done", personaId });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error("Error", { message });
      this.send({ type: "error", message });
    }
  }

  private async endSession(): Promise<void> {
    log.divider("SESSION ENDING");
    log.info("Generating weakness report...");
    if (!this.sessionId) {
      this.send({ type: "error", message: "No active session" });
      return;
    }

    this.dgTearingDown = true;
    this.clearDeepgramKeepalive();
    this.deepgram?.finish();
    this.deepgram = null;
    this.dgTearingDown = false;

    const report: WeaknessReport = await generateReport({
      topic: this.topic,
      userPosition: this.userPosition,
      history: this.history,
    });
    log.info("Report generated", { score: report.overallScore });

    await prisma.weaknessReport.create({
      data: {
        sessionId: this.sessionId,
        summary: report.summary,
        logicalFallacies: report.logicalFallacies as object,
        missedCounterarguments: report.missedCounterarguments as object,
        hesitationMoments: report.hesitationMoments as object,
        overallScore: report.overallScore,
      },
    });

    await prisma.debateSession.update({
      where: { id: this.sessionId },
      data: { endedAt: new Date() },
    });

    this.send({ type: "session_ended", report });
  }

  dispose(): void {
    this.dgTearingDown = true;
    this.clearDeepgramKeepalive();
    this.deepgram?.finish();
    this.deepgram = null;
  }
}
