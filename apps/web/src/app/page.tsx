"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PersonaId } from "@debate/shared-types";
import { PersonaAvatar, PERSONA_COLORS } from "../components/PersonaAvatar";

const PERSONA_PREVIEW: { id: PersonaId; name: string; tag: string }[] = [
  { id: "professor", name: "Professor", tag: "Cold logic" },
  { id: "street_fighter", name: "Street Fighter", tag: "No mercy" },
  { id: "empath", name: "Empath", tag: "Soft blade" },
];

export default function HomePage() {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [position, setPosition] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function handleEnter() {
    if (!topic.trim() || !position.trim()) return;
    const params = new URLSearchParams({
      topic: topic.trim(),
      position: position.trim(),
    });
    router.push(`/arena?${params.toString()}`);
  }

  const ready = Boolean(topic.trim() && position.trim());

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#06060a] text-white">
      {/* ───── BG VIDEO ───── */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{
          opacity: 0.28,
          filter: "saturate(0.85) contrast(1.08) brightness(0.95)",
        }}
      >
        <source src="/landing.mp4" type="video/mp4" />
      </video>

      {/* ───── ATMOSPHERIC OVERLAYS ───── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(6,6,10,0.55) 0%, rgba(6,6,10,0.35) 35%, rgba(6,6,10,0.65) 75%, rgba(6,6,10,0.92) 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 50%, transparent 35%, rgba(0,0,0,0.55) 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 85% 90%, rgba(233,75,60,0.10), transparent 45%), radial-gradient(circle at 15% 15%, rgba(107,127,215,0.07), transparent 45%)",
        }}
      />

      {/* ───── CONTENT ───── */}
      <div
        className={`relative z-10 flex min-h-screen flex-col transition-opacity duration-700 ${
          mounted ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* TOP NAV */}
        <nav className="flex items-center justify-between px-8 py-6 md:px-12">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-white text-[#06060a]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <path d="M14.5 2L9 13h5l-1.5 9L18 11h-5l1.5-9z" />
              </svg>
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">
              Debate Arena
            </span>
            <span className="ml-2 rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-white/40">
              v0.1 — beta
            </span>
          </div>

          <div className="hidden items-center gap-6 text-xs text-white/50 md:flex">
            <span className="font-mono">claude · silk tts · cartesia</span>
            <a
              href="#"
              className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 transition hover:border-white/25 hover:text-white"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
              Live
            </a>
          </div>
        </nav>

        {/* HERO + FORM */}
        <div className="flex flex-1 flex-col items-stretch px-8 pb-12 md:flex-row md:items-center md:gap-16 md:px-12 lg:px-20">
          {/* LEFT — HERO */}
          <section className="flex flex-1 flex-col justify-center pt-6 md:pt-0">
            <div className="mb-7 inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 backdrop-blur-md">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E94B3C] opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#E94B3C]" />
              </span>
              <span className="text-[11px] font-medium uppercase tracking-[0.25em] text-white/60">
                AI Debate Simulator
              </span>
            </div>

            <h1
              className="font-black leading-[0.92] tracking-[-0.035em] text-white"
              style={{ textWrap: "balance" }}
            >
              <span className="block text-5xl md:text-[5.5rem]">
                Three Opponents.
              </span>
              <span className="block bg-gradient-to-b from-white to-white/60 bg-clip-text text-5xl text-transparent md:text-[5.5rem]">
                One Position.
              </span>
              <span
                className="block text-5xl text-[#E94B3C] md:text-[5.5rem]"
                style={{
                  textShadow:
                    "0 0 80px rgba(233,75,60,0.45), 0 0 30px rgba(233,75,60,0.25)",
                }}
              >
                No Mercy.
              </span>
            </h1>

            <p className="mt-8 max-w-md text-base leading-[1.65] text-white/55 md:text-[17px]">
              State your argument. Face <span className="text-white/85">the Professor</span>, <span className="text-white/85">the Street Fighter</span>, and <span className="text-white/85">the Empath</span> — three live AI minds tuned to dismantle you. Walk away knowing exactly where you lost.
            </p>

            {/* tech strip */}
            <div className="mt-10 hidden items-center gap-5 text-[11px] font-mono uppercase tracking-widest text-white/30 md:flex">
              <div className="flex items-center gap-1.5">
                <div className="h-px w-6 bg-white/20" />
                Sub-second response
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-px w-6 bg-white/20" />
                Real-time voice
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-px w-6 bg-white/20" />
                Post-match analysis
              </div>
            </div>
          </section>

          {/* RIGHT — FORM CARD */}
          <section className="flex flex-1 items-center justify-center md:justify-end">
            <div className="relative w-full max-w-md">
              {/* Soft glow behind the card */}
              <div
                aria-hidden
                className="pointer-events-none absolute -inset-px rounded-[20px] opacity-60 blur-2xl"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(107,127,215,0.2), rgba(233,75,60,0.18) 50%, rgba(224,164,88,0.18))",
                }}
              />

              <div
                className="relative rounded-[20px] border border-white/[0.08] p-7"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(22,22,30,0.85) 0%, rgba(14,14,20,0.85) 100%)",
                  backdropFilter: "blur(24px) saturate(140%)",
                  WebkitBackdropFilter: "blur(24px) saturate(140%)",
                  boxShadow:
                    "0 1px 0 rgba(255,255,255,0.06) inset, 0 30px 80px -20px rgba(0,0,0,0.7)",
                }}
              >
                {/* Persona row */}
                <div className="mb-7 flex items-center justify-between">
                  {PERSONA_PREVIEW.map((p) => (
                    <div
                      key={p.id}
                      className="group flex flex-1 flex-col items-center"
                    >
                      <div
                        className="rounded-full p-1 transition-transform duration-300 group-hover:scale-110"
                        style={{
                          boxShadow: `0 0 0 1px ${PERSONA_COLORS[p.id]}40, 0 0 24px ${PERSONA_COLORS[p.id]}25`,
                        }}
                      >
                        <PersonaAvatar
                          personaId={p.id}
                          speaking={false}
                          size={44}
                          className="h-11 w-11"
                        />
                      </div>
                      <div
                        className="mt-2.5 text-[10px] font-bold uppercase tracking-[0.1em]"
                        style={{ color: PERSONA_COLORS[p.id] }}
                      >
                        {p.name}
                      </div>
                      <div className="text-[9px] font-mono uppercase tracking-wider text-white/30">
                        {p.tag}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="-mx-7 mb-6 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

                {/* Inputs */}
                <div className="space-y-5">
                  <Field
                    label="Debate Topic"
                    hint="What's the question?"
                  >
                    <input
                      suppressHydrationWarning
                      id="topic"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && ready) handleEnter();
                      }}
                      placeholder="e.g. Universal basic income should be mandatory"
                      className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-[15px] text-white placeholder-white/25 transition-all duration-200 focus:border-white/30 focus:bg-black/60 focus:outline-none focus:ring-2 focus:ring-white/10"
                    />
                  </Field>

                  <Field
                    label="Your Position"
                    hint={
                      position.trim()
                        ? `${position.trim().split(/\s+/).length} words`
                        : "Be specific"
                    }
                  >
                    <textarea
                      suppressHydrationWarning
                      id="position"
                      value={position}
                      onChange={(e) => setPosition(e.target.value)}
                      placeholder="State your argument clearly — this is what they'll attack..."
                      rows={3}
                      className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-[15px] leading-6 text-white placeholder-white/25 transition-all duration-200 focus:border-white/30 focus:bg-black/60 focus:outline-none focus:ring-2 focus:ring-white/10"
                    />
                  </Field>

                  <button
                    onClick={handleEnter}
                    disabled={!ready}
                    className="group relative mt-2 flex h-14 w-full items-center justify-center overflow-hidden rounded-xl text-[15px] font-semibold tracking-tight text-white transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-30"
                    style={{
                      background: ready
                        ? "linear-gradient(135deg, #E94B3C 0%, #c8392b 100%)"
                        : "linear-gradient(135deg, #2a2a35 0%, #1c1c24 100%)",
                      boxShadow: ready
                        ? "0 10px 40px -10px rgba(233,75,60,0.6), 0 0 0 1px rgba(255,255,255,0.08) inset"
                        : "0 0 0 1px rgba(255,255,255,0.05) inset",
                    }}
                  >
                    {/* Shine sweep */}
                    {ready && (
                      <span
                        aria-hidden
                        className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                      />
                    )}
                    <span className="relative flex items-center gap-2">
                      Enter the Arena
                      <span className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                        →
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-white/35">
                    <div className="flex items-center gap-2 font-mono">
                      <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px]">
                        ↵
                      </kbd>
                      <span>to launch</span>
                    </div>
                    <span className="font-mono uppercase tracking-wider">
                      Voice · Real-time
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* FOOTER STRIP */}
        <footer className="border-t border-white/5 px-8 py-4 md:px-12">
          <div className="flex flex-col items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-widest text-white/30 md:flex-row">
            <div>© 2026 — Built for the brave</div>
            <div className="flex items-center gap-4">
              <span>Anthropic Claude</span>
              <span className="text-white/15">·</span>
              <span>Silk TTS</span>
              <span className="text-white/15">·</span>
              <span>Cartesia</span>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/50">
          {label}
        </label>
        {hint && (
          <span className="text-[10px] font-mono uppercase tracking-wider text-white/30">
            {hint}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
