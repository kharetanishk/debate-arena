"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type {
  PersonaId,
  ServerMessage,
  WeaknessReport,
} from "@debate/shared-types";
import { PersonaAvatar, PERSONA_COLORS } from "../../components/PersonaAvatar";
import {
  DebateTranscript,
  type ChatMessage,
  type TranscriptThread,
} from "../../components/DebateTranscript";

type PersonaState = "idle" | "thinking" | "text_ready" | "speaking" | "done";

const PERSONAS: {
  id: PersonaId;
  name: string;
  tagline: string;
  color: string;
}[] = [
  {
    id: "professor",
    name: "Professor",
    tagline: "Cold logic and Socratic precision",
    color: PERSONA_COLORS.professor,
  },
  {
    id: "street_fighter",
    name: "Street Fighter",
    tagline: "Aggressive reframes and rhetorical haymakers",
    color: PERSONA_COLORS.street_fighter,
  },
  {
    id: "empath",
    name: "Empath",
    tagline: "Validate, then dismantle with moral framing",
    color: PERSONA_COLORS.empath,
  },
];

const INITIAL_PERSONA_STATE: Record<PersonaId, PersonaState> = {
  professor: "idle",
  street_fighter: "idle",
  empath: "idle",
};

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function personaMeta(id: PersonaId) {
  return PERSONAS.find((p) => p.id === id)!;
}

function badgeDotClass(state: PersonaState): string {
  switch (state) {
    case "idle":
      return "bg-white/30";
    case "thinking":
      return "bg-blue-400 animate-pulse";
    case "text_ready":
      return "bg-green-400";
    case "speaking":
      return "animate-pulse";
    case "done":
      return "bg-white/30";
  }
}

function badgeTextClass(state: PersonaState): string {
  switch (state) {
    case "idle":
      return "text-white/30";
    case "thinking":
      return "text-blue-300";
    case "text_ready":
      return "text-green-300";
    case "speaking":
      return "";
    case "done":
      return "text-white/40";
  }
}

function badgeLabel(state: PersonaState): string {
  switch (state) {
    case "idle":
      return "standby";
    case "thinking":
      return "thinking...";
    case "text_ready":
      return "ready";
    case "speaking":
      return "speaking";
    case "done":
      return "done";
  }
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

function MicButton({
  active,
  disabled,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={active ? "Stop recording" : "Start recording"}
      className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-40"
      style={{
        background: active ? "#E94B3C" : "rgba(255,255,255,0.06)",
        border: active ? "none" : "1px solid rgba(255,255,255,0.10)",
        boxShadow: active ? "0 0 30px rgba(233,75,60,0.5)" : "none",
      }}
    >
      {active && (
        <>
          <span
            aria-hidden
            className="mic-ring-1 absolute inset-0 rounded-2xl"
            style={{ border: "2px solid rgba(233,75,60,0.6)" }}
          />
          <span
            aria-hidden
            className="mic-ring-2 absolute inset-0 rounded-2xl"
            style={{ border: "2px solid rgba(233,75,60,0.4)" }}
          />
        </>
      )}

      {active ? (
        <div className="relative flex h-5 items-center gap-[3px]">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="mic-wave-bar"
              style={{
                background: "white",
                animationDelay: `${i * 100}ms`,
                animationDuration: `${500 + i * 80}ms`,
              }}
            />
          ))}
        </div>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="23" />
          <line x1="8" y1="23" x2="16" y2="23" />
        </svg>
      )}
    </button>
  );
}

function ReplyAllButton({
  visible,
  disabled,
  onClick,
}: {
  visible: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || !visible}
      aria-label="Reply to all opponents"
      className={`reply-all-btn group relative h-12 shrink-0 overflow-hidden rounded-2xl transition-all duration-500 ease-out ${
        visible
          ? "w-[11.5rem] translate-y-0 opacity-100"
          : "pointer-events-none w-0 translate-y-1 opacity-0"
      }`}
    >
      <span
        aria-hidden
        className="reply-all-glow absolute -inset-1 rounded-2xl bg-gradient-to-r from-[#6B7FD7] via-[#a855f7] to-[#E94B3C] opacity-60 blur-md transition-opacity duration-300 group-hover:opacity-90 group-active:opacity-100"
      />
      <span className="relative flex h-full items-center gap-2.5 overflow-hidden rounded-2xl border border-white/20 bg-[#12121a]/90 px-3.5 backdrop-blur-sm">
        <span
          aria-hidden
          className="reply-all-shimmer absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
        <span className="relative flex shrink-0 -space-x-1.5">
          {PERSONAS.map((persona) => (
            <span
              key={persona.id}
              className="h-5 w-5 rounded-full ring-2 ring-[#12121a] transition-transform duration-300 group-hover:-translate-y-0.5"
              style={{
                background: persona.color,
                boxShadow: `0 0 10px ${persona.color}55`,
              }}
            />
          ))}
        </span>
        <span className="relative min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-bold leading-none text-white">
            Reply to All
          </span>
          <span className="mt-0.5 block truncate text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">
            3 opponents
          </span>
        </span>
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 transition-colors group-hover:bg-white/15">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5 text-white/90"
          >
            <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
          </svg>
        </span>
      </span>
    </button>
  );
}

function ArenaContent() {
  const searchParams = useSearchParams();
  const topic = searchParams.get("topic") ?? "";
  const position = searchParams.get("position") ?? "";

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playAtRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const sttReadyRef = useRef(false);
  const pendingMicStart = useRef(false);
  const startMicRef = useRef<() => Promise<void>>(async () => {});
  const allRoundRef = useRef(0);
  const lastThreadRef = useRef<string | null>(null);

  function getAudioCtx(): AudioContext {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext({ sampleRate: 24000 });
      playAtRef.current = audioCtxRef.current.currentTime;
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }

  const [connected, setConnected] = useState(false);
  const [sttReady, setSttReady] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [personaStates, setPersonaStates] =
    useState<Record<PersonaId, PersonaState>>(INITIAL_PERSONA_STATE);
  const [personaTexts, setPersonaTexts] = useState<Record<PersonaId, string>>({
    professor: "",
    street_fighter: "",
    empath: "",
  });
  const [personaAudioAvailable, setPersonaAudioAvailable] = useState<
    Record<PersonaId, boolean>
  >({
    professor: false,
    street_fighter: false,
    empath: false,
  });
  const [activeAudio, setActiveAudio] = useState<PersonaId | null>(null);
  const [spotlightPersona, setSpotlightPersona] = useState<PersonaId | null>(
    null,
  );
  const [canReplyAll, setCanReplyAll] = useState(false);
  const [threads, setThreads] = useState<TranscriptThread[]>([]);
  const [replyMode, setReplyMode] = useState<"all" | PersonaId | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(true);
  const [partialText, setPartialText] = useState("");
  const [finalSegments, setFinalSegments] = useState("");
  const [report, setReport] = useState<WeaknessReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const wsUrl =
    (process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000") + "/ws/debate";

  function sendWs(msg: object) {
    wsRef.current?.send(JSON.stringify(msg));
  }

  const appendPersonaToThread = useCallback(
    (threadId: string, personaId: PersonaId, text: string) => {
      const persona = personaMeta(personaId);
      const message: ChatMessage = {
        id: newId(),
        role: "persona",
        name: persona.name,
        text,
        color: persona.color,
        personaId,
      };
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? { ...thread, messages: [...thread.messages, message] }
            : thread,
        ),
      );
    },
    [],
  );

  const commitUserTurn = useCallback(
    (text: string, mode: "all" | PersonaId | null) => {
      const effectiveMode = mode ?? "all";
      const userMessage: ChatMessage = {
        id: newId(),
        role: "user",
        name: "You",
        text,
      };

      if (effectiveMode !== "all") {
        const persona = personaMeta(effectiveMode);
        const threadId = `direct-${effectiveMode}`;
        lastThreadRef.current = threadId;
        setThreads((prev) => {
          const existing = prev.find((t) => t.id === threadId);
          if (existing) {
            return prev.map((thread) =>
              thread.id === threadId
                ? { ...thread, messages: [...thread.messages, userMessage] }
                : thread,
            );
          }
          return [
            ...prev,
            {
              id: threadId,
              kind: "direct",
              title: `You ↔ ${persona.name}`,
              subtitle: "Direct reply thread",
              targetPersona: effectiveMode,
              accentColor: persona.color,
              messages: [userMessage],
            },
          ];
        });
        return;
      }

      allRoundRef.current += 1;
      const threadId = `all-${allRoundRef.current}`;
      lastThreadRef.current = threadId;
      setThreads((prev) => [
        ...prev,
        {
          id: threadId,
          kind: "all",
          title: `Round ${allRoundRef.current}`,
          subtitle: "You vs All Opponents",
          messages: [userMessage],
        },
      ]);
    },
    [],
  );

  const pauseAudio = useCallback(() => {
    // Stop ALL scheduled sources immediately
    for (const source of scheduledSourcesRef.current) {
      try {
        source.stop(0);
      } catch {
        // already stopped
      }
    }
    scheduledSourcesRef.current = [];

    // Suspend the AudioContext to stop any residual / buffered audio
    void audioCtxRef.current?.suspend();

    // Reset the play cursor
    if (audioCtxRef.current) {
      playAtRef.current = audioCtxRef.current.currentTime;
    }

    setActiveAudio(null);
    setSpotlightPersona(null);
    setPersonaStates((prev) => {
      const next = { ...prev };
      for (const p of PERSONAS) {
        if (next[p.id] === "speaking") next[p.id] = "done";
      }
      return next;
    });
  }, []);

  const scheduleAudio = useCallback(
    (base64Pcm: string, personaId: PersonaId) => {
      const ctx = getAudioCtx();
      const raw = atob(base64Pcm);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const int16 = new Int16Array(bytes.buffer);

      const buffer = ctx.createBuffer(1, int16.length, 24000);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < int16.length; i++) {
        channel[i] = int16[i] / 32768;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      scheduledSourcesRef.current.push(source);
      source.onended = () => {
        scheduledSourcesRef.current = scheduledSourcesRef.current.filter(
          (s) => s !== source,
        );
      };

      const start = Math.max(playAtRef.current, ctx.currentTime);
      source.start(start);
      playAtRef.current = start + buffer.duration;

      setActiveAudio(personaId);
      setPersonaStates((prev) => ({ ...prev, [personaId]: "speaking" }));
    },
    [],
  );

  useEffect(() => {
    sttReadyRef.current = sttReady;
  }, [sttReady]);

  const liveTranscript = [finalSegments, partialText].filter(Boolean).join(" ").trim();

  const handleServerMessage = useCallback(
    (msg: ServerMessage) => {
      switch (msg.type) {
        case "session_started":
          setConnected(true);
          setSttReady(false);
          setReplyMode(null);
          allRoundRef.current = 0;
          lastThreadRef.current = null;
          setThreads([
            {
              id: "opening",
              kind: "opening",
              title: "Opening Statement",
              subtitle: "Your starting position",
              messages: [
                {
                  id: newId(),
                  role: "user",
                  name: "You",
                  text: position,
                },
              ],
            },
          ]);
          break;
        case "stt_ready":
          setSttReady(true);
          if (msg.replyTarget !== undefined) {
            setReplyMode(msg.replyTarget ?? "all");
          }
          if (pendingMicStart.current) {
            pendingMicStart.current = false;
            void startMicRef.current();
          }
          break;
        case "stt_partial":
          setPartialText(msg.text);
          break;
        case "stt_final":
          setFinalSegments((prev) => (prev ? `${prev} ${msg.text}` : msg.text));
          setPartialText("");
          break;
        case "persona_thinking":
          setPersonaStates((prev) => ({
            ...prev,
            [msg.personaId]: "thinking",
          }));
          setPersonaTexts((prev) => ({ ...prev, [msg.personaId]: "" }));
          break;
        case "persona_text_chunk":
          setPersonaTexts((prev) => ({
            ...prev,
            [msg.personaId]: prev[msg.personaId] + msg.text,
          }));
          break;
        case "persona_text_done": {
          const threadId = lastThreadRef.current;
          if (threadId) {
            appendPersonaToThread(threadId, msg.personaId, msg.text);
          }
          break;
        }
        case "personas_ready":
          setPersonaTexts((prev) => ({ ...prev, ...msg.responses }));
          setPersonaStates((prev) => {
            const next = { ...prev };
            for (const persona of PERSONAS) {
              if (msg.responses[persona.id]) {
                next[persona.id] = "text_ready";
              }
            }
            return next;
          });
          setPersonaAudioAvailable((prev) => ({
            ...prev,
            professor: msg.responses.professor
              ? true
              : prev.professor,
            street_fighter: msg.responses.street_fighter
              ? true
              : prev.street_fighter,
            empath: msg.responses.empath ? true : prev.empath,
          }));
          if (msg.replyTarget !== undefined) {
            setReplyMode(msg.replyTarget ?? "all");
          }
          setPartialText("");
          setFinalSegments("");
          setTranscriptOpen(true);
          break;
        case "persona_audio_chunk":
          scheduleAudio(msg.data, msg.personaId);
          break;
        case "persona_audio_done":
          setPersonaStates((prev) => ({ ...prev, [msg.personaId]: "done" }));
          setActiveAudio(null);
          setSpotlightPersona(null);
          setCanReplyAll(true);
          break;
        case "session_ended":
          setReport(msg.report);
          break;
        case "error":
          setError(msg.message);
          break;
      }
    },
    [appendPersonaToThread, position, scheduleAudio],
  );

  const handleServerMessageRef = useRef(handleServerMessage);
  handleServerMessageRef.current = handleServerMessage;

  useEffect(() => {
    if (!topic || !position) return;

    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "start_session",
          topic,
          userPosition: position,
        }),
      );
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        handleServerMessageRef.current(msg);
      } catch {
        // ignore non-JSON
      }
    };

    ws.onerror = (e) => {
      const msg = e instanceof ErrorEvent ? e.message : "WebSocket error";
      setError(msg);
      console.error("WS error:", msg);
    };
    ws.onclose = () => setConnected(false);

    return () => {
      ws.close();
    };
  }, [topic, position, wsUrl]);

  useEffect(() => {
    if (!connected) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [connected]);

  useEffect(() => {
    return () => {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      void micCtxRef.current?.close();
      micCtxRef.current = null;
    };
  }, []);

  async function stopMic() {
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (micCtxRef.current) {
      await micCtxRef.current.close();
      micCtxRef.current = null;
    }
    setMicActive(false);
  }

  async function startMic() {
    if (!sttReadyRef.current) {
      setError("Speech recognition is still connecting. Wait a moment.");
      return;
    }
    if (micActive) return;

    getAudioCtx();
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      micCtxRef.current = ctx;
      await ctx.audioWorklet.addModule("/audio-recorder-worklet.js");
      const source = ctx.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(ctx, "recorder-processor");

      worklet.port.onmessage = (event) => {
        if (!sttReadyRef.current || wsRef.current?.readyState !== WebSocket.OPEN) {
          return;
        }
        const buf = event.data as ArrayBuffer;
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        wsRef.current.send(
          JSON.stringify({ type: "audio_chunk", data: btoa(binary) }),
        );
      };

      source.connect(worklet);
      setMicActive(true);
      setPartialText("");
      setFinalSegments("");
    } catch {
      setError("Microphone access denied. Allow mic access and try again.");
    }
  }

  startMicRef.current = startMic;

  async function toggleMic() {
    getAudioCtx();
    if (micActive) await stopMic();
    else await startMic();
  }

  async function endTurn() {
    const text = liveTranscript;
    if (!text) {
      setError("No speech detected. Speak into the mic, then click End Turn.");
      return;
    }
    await stopMic();
    commitUserTurn(text, replyMode);
    setPartialText("");
    setFinalSegments("");
    setTranscriptOpen(true);
    sendWs({ type: "user_turn_end" });
  }

  function listenToPersona(personaId: PersonaId) {
    // Toggle: clicking the currently playing persona pauses
    if (activeAudio === personaId) {
      pauseAudio();
      return;
    }

    // Pause any current audio cleanly (also suspends the AudioContext)
    pauseAudio();

    // Small delay to let the AudioContext fully suspend before we resume
    setTimeout(() => {
      const ctx = audioCtxRef.current;
      if (ctx?.state === "suspended") {
        void ctx.resume();
      }
      if (ctx) {
        playAtRef.current = ctx.currentTime;
      }
      setActiveAudio(personaId);
      setSpotlightPersona(personaId);
      sendWs({ type: "request_persona_audio", persona: personaId });
    }, 50);
  }

  function replyToPersona(personaId: PersonaId) {
    pauseAudio();
    setSttReady(false);
    setReplyMode(personaId);
    setTranscriptOpen(true);
    setPersonaTexts((prev) => ({ ...prev, [personaId]: "" }));
    setPersonaStates((prev) => ({ ...prev, [personaId]: "idle" }));
    pendingMicStart.current = true;
    sendWs({ type: "answer_persona", persona: personaId });
    setCanReplyAll(false);
  }

  function replyAll() {
    pauseAudio();
    setSttReady(false);
    setReplyMode("all");
    setTranscriptOpen(true);
    pendingMicStart.current = true;
    sendWs({ type: "answer_all" });
  }

  function endSession() {
    wsRef.current?.send(JSON.stringify({ type: "end_session" }));
  }

  if (!topic || !position) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0f0f13]">
        <p className="text-white/40">Missing topic or position.</p>
      </main>
    );
  }

  if (report) {
    return (
      <main className="min-h-screen bg-[#0f0f13] px-6 py-12">
        <div className="mx-auto max-w-3xl">
          <h1 className="mb-2 text-3xl font-bold text-white">
            Debate Analysis
          </h1>
          <p className="mb-8 text-white/50">{topic}</p>
          <div className="mb-8 rounded-2xl border border-white/[0.06] bg-[#16161f] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Overall Score</h2>
              <span className="text-4xl font-black text-[#E0A458]">
                {report.overallScore}/100
              </span>
            </div>
            <p className="text-white/70">{report.summary}</p>
          </div>
          {report.logicalFallacies.length > 0 && (
            <section className="mb-8">
              <h2 className="mb-4 text-xl font-semibold text-[#E94B3C]">
                Logical Fallacies
              </h2>
              <div className="space-y-3">
                {report.logicalFallacies.map((f, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/[0.06] bg-[#16161f] p-4"
                  >
                    <p className="font-semibold text-[#E94B3C]">{f.name}</p>
                    <p className="mt-1 italic text-white/40">
                      &ldquo;{f.quote}&rdquo;
                    </p>
                    <p className="mt-2 text-sm text-white/60">{f.explanation}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    );
  }

  const endTurnActive =
    connected && sttReady && (micActive || !!liveTranscript);

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0f0f13] text-white">
      {/* HEADER */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/5 bg-[#0f0f13] px-6">
        <div className="flex min-w-0 items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-white">⚔</span>
            <span className="text-lg font-bold text-white">Debate Arena</span>
          </div>
          <span className="max-w-sm truncate rounded-full bg-white/5 px-4 py-1.5 text-sm text-white/60">
            {topic}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "animate-pulse bg-green-400" : "bg-white/20"
              }`}
            />
            <span
              className={`text-xs ${
                connected ? "text-green-400" : "text-white/30"
              }`}
            >
              {connected ? "Live" : "Connecting"}
            </span>
          </div>
          <button
            onClick={endSession}
            disabled={!connected}
            className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            End &amp; Analyze ↗
          </button>
        </div>
      </header>

      {error && (
        <div className="shrink-0 border-b border-[#E94B3C]/30 bg-[#E94B3C]/10 px-6 py-2 text-sm text-[#E94B3C]">
          {error}
        </div>
      )}

      {/* PERSONA CARDS */}
      <section className="min-h-0 flex-1 overflow-hidden">
        <div
          className={`personas-container ${
            spotlightPersona ? "spotlight-mode" : "normal-mode"
          }`}
          data-spotlight={spotlightPersona ?? "none"}
        >
          {PERSONAS.map((persona) => {
            const state = personaStates[persona.id];
            const text = personaTexts[persona.id];
            const isSpeaking =
              state === "speaking" && activeAudio === persona.id;
            const isSpotlight = spotlightPersona === persona.id;
            const audioReady = personaAudioAvailable[persona.id];
            const showListen =
              audioReady && (state === "text_ready" || isSpeaking);
            const showListenAgain =
              audioReady && state === "done" && activeAudio !== persona.id;
            const showReply = state === "done";

            const sentences = text
              ? text.split(/(?<=[.!?])\s+/).filter(Boolean)
              : [];

            return (
              <div
                key={persona.id}
                className={`persona-card bg-[#16161f] p-6 ${
                  isSpotlight ? "spotlight-active" : ""
                }`}
                style={{
                  background: isSpotlight
                    ? `linear-gradient(180deg, ${persona.color}1A 0%, #16161f 50%)`
                    : isSpeaking
                      ? `linear-gradient(180deg, ${persona.color}10 0%, #16161f 60%)`
                      : "#16161f",
                  border: isSpotlight
                    ? `2px solid ${persona.color}`
                    : undefined,
                  boxShadow: isSpotlight
                    ? `0 0 80px ${persona.color}4D, 0 0 160px ${persona.color}1A`
                    : undefined,
                  borderRadius: isSpotlight ? 20 : 0,
                  margin: isSpotlight ? "8px 12px" : 0,
                }}
              >
                {/* TOP: Avatar + Name + Status */}
                <div className="flex shrink-0 items-start gap-4">
                  <div
                    className="relative rounded-full p-1 transition-all duration-300"
                    style={{
                      boxShadow: isSpeaking
                        ? `0 0 0 3px ${persona.color}, 0 0 0 6px #0f0f13, 0 0 32px ${persona.color}66`
                        : "none",
                    }}
                  >
                    <PersonaAvatar
                      personaId={persona.id}
                      speaking={isSpeaking}
                      size={isSpotlight ? 96 : 80}
                      className={isSpotlight ? "h-24 w-24" : "h-20 w-20"}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`font-black leading-tight ${
                          isSpotlight ? "text-3xl" : "text-2xl"
                        }`}
                        style={{ color: persona.color }}
                      >
                        {persona.name}
                      </h3>
                      <span
                        className={`flex shrink-0 items-center gap-1.5 rounded-full bg-white/5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${badgeTextClass(
                          state,
                        )}`}
                        style={
                          state === "speaking"
                            ? { color: persona.color }
                            : undefined
                        }
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${badgeDotClass(
                            state,
                          )}`}
                          style={
                            state === "speaking"
                              ? { background: persona.color }
                              : undefined
                          }
                        />
                        {badgeLabel(state)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-white/40">
                      {persona.tagline}
                    </p>
                  </div>
                </div>

                {/* MIDDLE: Response text — bubbles in spotlight, plain in normal */}
                {isSpotlight && sentences.length > 0 ? (
                  <div className="spotlight-bubbles my-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-2">
                    {sentences.map((sentence, i) => (
                      <div
                        key={i}
                        className="bubble-in max-w-[88%] self-start"
                        style={{ animationDelay: `${i * 120}ms` }}
                      >
                        <div
                          className="rounded-2xl rounded-bl-sm px-4 py-3 text-[15px] leading-7"
                          style={{
                            background: `${persona.color}14`,
                            border: `1px solid ${persona.color}33`,
                            color: "rgba(255,255,255,0.9)",
                          }}
                        >
                          {sentence}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="my-4 min-h-0 flex-1 overflow-y-auto pr-1 text-sm leading-7 text-white/80">
                    {text ? (
                      text
                    ) : state === "idle" ? (
                      <span className="text-white/20">
                        Awaiting your argument...
                      </span>
                    ) : state === "thinking" ? (
                      <span className="text-2xl text-white/30">
                        <span
                          className="inline-block animate-bounce"
                          style={{ animationDelay: "0ms" }}
                        >
                          ·
                        </span>
                        <span
                          className="inline-block animate-bounce"
                          style={{ animationDelay: "150ms" }}
                        >
                          ·
                        </span>
                        <span
                          className="inline-block animate-bounce"
                          style={{ animationDelay: "300ms" }}
                        >
                          ·
                        </span>
                      </span>
                    ) : (
                      ""
                    )}
                  </div>
                )}

                {/* BOTTOM: Buttons */}
                <div className="mt-auto flex shrink-0 flex-col gap-2 border-t border-white/5 pt-4">
                  {showListen && (
                    <button
                      onClick={() => listenToPersona(persona.id)}
                      disabled={
                        activeAudio !== null && activeAudio !== persona.id
                      }
                      className={`w-full rounded-xl py-3 text-sm font-semibold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-30 ${
                        isSpeaking ? "animate-pulse" : ""
                      }`}
                      style={{
                        background: `${persona.color}26`,
                        border: `1px solid ${persona.color}66`,
                        color: persona.color,
                      }}
                    >
                      {isSpeaking
                        ? "⏸  Pause"
                        : `▶  Listen to ${persona.name}`}
                    </button>
                  )}

                  {showListenAgain && (
                    <button
                      onClick={() => listenToPersona(persona.id)}
                      disabled={activeAudio !== null}
                      className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2 text-xs text-white/40 transition hover:bg-white/[0.06] hover:text-white/60 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      ▶  Listen again
                    </button>
                  )}

                  {showReply && (
                    <button
                      onClick={() => replyToPersona(persona.id)}
                      className="w-full rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                    >
                      ↩  Reply to {persona.name}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* TRANSCRIPT */}
      <DebateTranscript
        threads={threads}
        filter={replyMode}
        liveText={liveTranscript}
        isLive={micActive}
        expanded={transcriptOpen}
        onToggle={() => setTranscriptOpen((open) => !open)}
      />

      {/* BOTTOM BAR */}
      <footer className="relative flex h-20 shrink-0 items-center gap-4 border-t border-white/5 bg-[#0a0a0f] px-6">
        {replyMode && replyMode !== "all" && (
          <div className="pointer-events-none absolute -top-11 left-6 flex items-center gap-2 rounded-full border border-white/10 bg-[#16161f]/95 px-3 py-1.5 backdrop-blur-sm">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: personaMeta(replyMode).color }}
            />
            <span className="text-xs font-medium text-white/70">
              Replying to {personaMeta(replyMode).name}
            </span>
          </div>
        )}
        {replyMode === "all" && (
          <div className="pointer-events-none absolute -top-11 left-6 flex items-center gap-2 rounded-full border border-[#6B7FD7]/30 bg-[#6B7FD7]/10 px-3 py-1.5 backdrop-blur-sm">
            <span className="text-xs font-medium text-[#9aa8e8]">
              Replying to all opponents
            </span>
          </div>
        )}

        <MicButton
          active={micActive}
          disabled={!sttReady && !micActive}
          onClick={() => void toggleMic()}
        />

        {micActive && (
          <div className="pointer-events-none absolute left-1/2 top-2 max-w-sm -translate-x-1/2 truncate px-4 text-center text-[11px] text-white/45">
            {liveTranscript ? `Hearing: ${liveTranscript}` : "Listening…"}
          </div>
        )}

        <button
          onClick={endTurn}
          disabled={!endTurnActive}
          className={`h-12 flex-1 rounded-2xl text-sm font-semibold transition-all ${
            endTurnActive
              ? "border border-white/15 bg-white/[0.08] text-white/80 hover:bg-white/[0.12] hover:text-white"
              : "cursor-not-allowed border border-white/5 bg-white/[0.03] text-white/20"
          }`}
        >
          End Turn
        </button>

        <ReplyAllButton
          visible={canReplyAll && !micActive}
          disabled={micActive || !canReplyAll}
          onClick={replyAll}
        />

        <span className="w-16 shrink-0 text-right font-mono text-sm text-white/30">
          {formatTimer(elapsed)}
        </span>
      </footer>
    </div>
  );
}

export default function ArenaPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0f0f13]">
          <p className="text-white/40">Loading arena...</p>
        </main>
      }
    >
      <ArenaContent />
    </Suspense>
  );
}
