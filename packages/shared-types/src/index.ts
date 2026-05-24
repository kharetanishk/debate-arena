export type PersonaId = "professor" | "street_fighter" | "empath";

export type SilkVoiceConfig = {
  model: "muga" | "mulberry";
  description?: string;
};

export interface PersonaMeta {
  id: PersonaId;
  name: string;
  tagline: string;
  color: string;
  silk: SilkVoiceConfig;
}

export interface LogicalFallacy {
  name: string;
  quote: string;
  explanation: string;
}

export interface HesitationMoment {
  timestamp: string;
  note: string;
}

export interface WeaknessReport {
  summary: string;
  logicalFallacies: LogicalFallacy[];
  missedCounterarguments: string[];
  hesitationMoments: HesitationMoment[];
  overallScore: number;
}

export interface DebateTurn {
  id: string;
  sessionId: string;
  turnIndex: number;
  speaker: string;
  text: string;
  startedAt: Date;
  endedAt: Date | null;
}

export interface DebateSession {
  id: string;
  topic: string;
  userPosition: string;
  createdAt: Date;
  endedAt: Date | null;
  turns: DebateTurn[];
  report?: WeaknessReport | null;
}

export type ClientMessage =
  | { type: "start_session"; topic: string; userPosition: string }
  | { type: "audio_chunk"; data: string }
  | { type: "user_turn_end" }
  | { type: "interrupt" }
  | { type: "end_session" }
  | { type: "request_persona_audio"; persona: PersonaId }
  | { type: "answer_persona"; persona: PersonaId }
  | { type: "answer_all" };

export type ServerMessage =
  | { type: "session_started"; sessionId: string }
  | { type: "stt_partial"; text: string }
  | { type: "stt_final"; text: string }
  | { type: "persona_thinking"; personaId: PersonaId }
  | { type: "persona_text_chunk"; personaId: PersonaId; text: string }
  | { type: "persona_text_done"; personaId: PersonaId; text: string }
  | { type: "persona_audio_chunk"; personaId: PersonaId; data: string }
  | { type: "persona_audio_done"; personaId: PersonaId }
  | {
      type: "personas_ready";
      responses: Record<PersonaId, string>;
      replyTarget?: PersonaId | null;
    }
  | { type: "turn_complete"; turnIndex: number }
  | { type: "session_ended"; report: WeaknessReport }
  | { type: "stt_ready"; replyTarget?: PersonaId | null }
  | { type: "error"; message: string };
