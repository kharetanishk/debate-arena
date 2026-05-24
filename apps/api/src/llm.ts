import Anthropic from "@anthropic-ai/sdk";
import type { PersonaId } from "@debate/shared-types";
import { PERSONAS } from "@debate/personas";
import { env } from "./env.js";

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

export interface TranscriptEntry {
  speaker: string;
  text: string;
}

export interface StreamPersonaOptions {
  persona: PersonaId;
  topic: string;
  userPosition: string;
  history: TranscriptEntry[];
  replyTarget?: PersonaId | null;
}

function relevantHistory(
  history: TranscriptEntry[],
  replyTarget?: PersonaId | null,
): TranscriptEntry[] {
  if (replyTarget) {
    const targetName = PERSONAS[replyTarget].name;
    return history.filter(
      (entry) => entry.speaker === "User" || entry.speaker === targetName,
    );
  }
  return history;
}

export async function* streamPersonaResponse(
  opts: StreamPersonaOptions,
): AsyncGenerator<string> {
  const persona = PERSONAS[opts.persona];
  const scopedHistory = relevantHistory(opts.history, opts.replyTarget);
  const recentHistory = scopedHistory.slice(-8);

  const replyNote =
    opts.replyTarget === opts.persona
      ? `\nThe user is directly addressing YOU in a 1-on-1 exchange. Respond only as ${persona.name}.`
      : opts.replyTarget
        ? `\nThe user is replying to ${PERSONAS[opts.replyTarget].name}, not you.`
        : "";

  const userMessage = `Topic: ${opts.topic}
User's position: ${opts.userPosition}
Conversation so far:
${recentHistory.length > 0 ? recentHistory.map((h) => `${h.speaker}: ${h.text}`).join("\n") : "(none)"}${replyNote}
Respond as ${persona.name} in 2-3 sentences max.`;

  const stream = client.messages.stream({
    model: env.ANTHROPIC_MODEL,
    max_tokens: 150,
    system: persona.systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      yield event.delta.text;
    }
  }
}
