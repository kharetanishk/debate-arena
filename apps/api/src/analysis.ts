import Anthropic from "@anthropic-ai/sdk";
import type { WeaknessReport } from "@debate/shared-types";
import { ANALYSIS_SYSTEM_PROMPT } from "@debate/personas";
import { env } from "./env.js";
import type { TranscriptEntry } from "./llm.js";

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

function stripCodeFences(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function fallbackReport(): WeaknessReport {
  return {
    summary: "Analysis could not be generated. Review the transcript manually.",
    logicalFallacies: [],
    missedCounterarguments: [],
    hesitationMoments: [],
    overallScore: 50,
  };
}

export async function generateReport(opts: {
  topic: string;
  userPosition: string;
  history: TranscriptEntry[];
}): Promise<WeaknessReport> {
  const transcriptText =
    opts.history.length > 0
      ? opts.history.map((h) => `${h.speaker}: ${h.text}`).join("\n")
      : "(empty transcript)";

  const userMessage = `Debate topic: ${opts.topic}
User's opening position: ${opts.userPosition}

Full transcript:
${transcriptText}`;

  try {
    const response = await client.messages.create({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 1024,
      system: ANALYSIS_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });

    const block = response.content[0];
    if (block.type !== "text") return fallbackReport();

    const cleaned = stripCodeFences(block.text);
    const parsed = JSON.parse(cleaned) as WeaknessReport;

    return {
      summary: parsed.summary ?? fallbackReport().summary,
      logicalFallacies: parsed.logicalFallacies ?? [],
      missedCounterarguments: parsed.missedCounterarguments ?? [],
      hesitationMoments: parsed.hesitationMoments ?? [],
      overallScore:
        typeof parsed.overallScore === "number" ? parsed.overallScore : 50,
    };
  } catch {
    return fallbackReport();
  }
}
