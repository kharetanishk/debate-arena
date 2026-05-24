"use client";

import type { PersonaId } from "@debate/shared-types";
import { PersonaAvatar } from "./PersonaAvatar";

export interface ChatMessage {
  id: string;
  role: "user" | "persona";
  name: string;
  text: string;
  color?: string;
  personaId?: PersonaId;
}

export interface TranscriptThread {
  id: string;
  kind: "opening" | "all" | "direct";
  title: string;
  subtitle?: string;
  targetPersona?: PersonaId;
  accentColor?: string;
  messages: ChatMessage[];
}

function threadVisible(
  thread: TranscriptThread,
  filter: "all" | PersonaId | null,
): boolean {
  if (!filter || filter === "all") return true;
  return (
    thread.kind === "opening" ||
    thread.kind === "all" ||
    (thread.kind === "direct" && thread.targetPersona === filter)
  );
}

function filterLabel(filter: "all" | PersonaId | null): string | null {
  if (!filter || filter === "all") return null;
  const names: Record<PersonaId, string> = {
    professor: "Professor",
    street_fighter: "Street Fighter",
    empath: "Empath",
  };
  return names[filter];
}

export function DebateTranscript({
  threads,
  filter,
  liveText,
  isLive,
  expanded,
  onToggle,
}: {
  threads: TranscriptThread[];
  filter: "all" | PersonaId | null;
  liveText?: string;
  isLive: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const visible = threads.filter((t) => threadVisible(t, filter));
  const messageCount = visible.reduce((n, t) => n + t.messages.length, 0);
  const filterName = filterLabel(filter);

  return (
    <section className="transcript-panel shrink-0 border-t border-white/[0.06] bg-[#0a0a0f]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between px-5 py-3 transition hover:bg-white/[0.02]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.04]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="h-4 w-4 text-white/50"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="min-w-0 text-left">
            <p className="text-sm font-semibold text-white/90">Debate Transcript</p>
            <p className="truncate text-xs text-white/40">
              {filterName
                ? `Showing you ↔ ${filterName} + shared rounds`
                : "All conversation threads"}
            </p>
          </div>
          <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs font-medium text-white/50">
            {messageCount}
          </span>
        </div>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`h-4 w-4 shrink-0 text-white/40 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {expanded && (
        <div className="transcript-scroll max-h-[min(42vh,360px)] overflow-y-auto px-5 pb-4">
          {visible.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-8 text-center">
              <p className="text-sm text-white/40">No messages in this thread yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {visible.map((thread) => (
                <article
                  key={thread.id}
                  className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#12121a]"
                  style={{
                    boxShadow:
                      thread.kind === "direct" && thread.accentColor
                        ? `inset 3px 0 0 ${thread.accentColor}`
                        : thread.kind === "all"
                          ? "inset 3px 0 0 rgba(107,127,215,0.8)"
                          : "inset 3px 0 0 rgba(255,255,255,0.15)",
                  }}
                >
                  <header className="flex items-start justify-between gap-3 border-b border-white/[0.05] px-4 py-3">
                    <div>
                      <h3 className="text-sm font-bold text-white/90">{thread.title}</h3>
                      {thread.subtitle && (
                        <p className="mt-0.5 text-[11px] uppercase tracking-[0.14em] text-white/35">
                          {thread.subtitle}
                        </p>
                      )}
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                      style={{
                        background:
                          thread.kind === "direct"
                            ? `${thread.accentColor ?? "#fff"}18`
                            : thread.kind === "all"
                              ? "rgba(107,127,215,0.12)"
                              : "rgba(255,255,255,0.06)",
                        color:
                          thread.kind === "direct"
                            ? thread.accentColor
                            : thread.kind === "all"
                              ? "#9aa8e8"
                              : "rgba(255,255,255,0.45)",
                      }}
                    >
                      {thread.kind === "direct"
                        ? "1-on-1"
                        : thread.kind === "all"
                          ? "All"
                          : "Opening"}
                    </span>
                  </header>

                  <div className="space-y-3 px-3 py-3">
                    {thread.messages.map((msg) =>
                      msg.role === "user" ? (
                        <div key={msg.id} className="flex justify-end">
                          <div className="max-w-[85%]">
                            <p className="mb-1 pr-1 text-right text-[10px] font-semibold uppercase tracking-wider text-white/35">
                              You
                            </p>
                            <div className="rounded-2xl rounded-br-md bg-gradient-to-br from-white/[0.10] to-white/[0.05] px-4 py-2.5 text-sm leading-relaxed text-white/90 ring-1 ring-white/[0.08]">
                              {msg.text}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div key={msg.id} className="flex items-end gap-2.5">
                          {msg.personaId ? (
                            <PersonaAvatar
                              personaId={msg.personaId}
                              speaking={false}
                              size={32}
                              className="h-8 w-8 shrink-0"
                            />
                          ) : (
                            <div className="h-8 w-8 shrink-0 rounded-full bg-white/10" />
                          )}
                          <div className="max-w-[85%]">
                            <p
                              className="mb-1 pl-1 text-[10px] font-semibold uppercase tracking-wider"
                              style={{ color: msg.color ?? "rgba(255,255,255,0.45)" }}
                            >
                              {msg.name}
                            </p>
                            <div
                              className="rounded-2xl rounded-bl-md px-4 py-2.5 text-sm leading-relaxed text-white/85 ring-1"
                              style={{
                                background: `${msg.color ?? "#fff"}12`,
                                borderColor: `${msg.color ?? "#fff"}28`,
                              }}
                            >
                              {msg.text}
                            </div>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                </article>
              ))}

              {isLive && liveText && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md border border-[#E94B3C]/25 bg-[#E94B3C]/10 px-4 py-2.5">
                    <p className="mb-1 text-right text-[10px] font-semibold uppercase tracking-wider text-[#E94B3C]/70">
                      Live
                    </p>
                    <p className="text-sm italic text-white/75">{liveText}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
