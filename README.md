# Debate Arena

**A real-time voice debate simulator where you argue against three AI personas — each with a distinct personality, voice, and debating style.**

Pick a topic, state your position, speak your arguments into the mic, and face off against the **Professor** (cold logic), **Street Fighter** (aggressive reframes), and **Empath** (moral framing). When the session ends, Claude analyzes your performance and delivers a brutal weakness report.

Built as a **pnpm + Turborepo monorepo** with a **Next.js** frontend, a **Fastify WebSocket API**, **Deepgram** speech-to-text, **Anthropic Claude** for debate + analysis, **Silk TTS** for persona voices, and **PostgreSQL** for session persistence.

---

## Table of Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Tech Stack](#tech-stack)
4. [Repository Structure](#repository-structure)
5. [Prerequisites](#prerequisites)
6. [Quick Start](#quick-start)
7. [Environment Variables](#environment-variables)
8. [Running the Application](#running-the-application)
9. [How a Debate Session Works](#how-a-debate-session-works)
10. [WebSocket Protocol](#websocket-protocol)
11. [HTTP Endpoints](#http-endpoints)
12. [Database Schema](#database-schema)
13. [AI Personas](#ai-personas)
14. [Audio Pipeline](#audio-pipeline)
15. [Reply Modes & Transcript Threads](#reply-modes--transcript-threads)
16. [Package Reference](#package-reference)
17. [Development](#development)
18. [Troubleshooting](#troubleshooting)

---

## Features

| Feature | Description |
|---------|-------------|
| **Live voice input** | Browser mic → server-side Deepgram STT with partial + final transcripts |
| **Three AI opponents** | Parallel Claude responses with unique system prompts per persona |
| **On-demand TTS** | Persona audio streamed via Silk API when you click "Listen" |
| **1-on-1 or group reply** | Reply to one character or all three in the next round |
| **Threaded transcript** | Opening statement, all-opponent rounds, and direct 1-on-1 threads |
| **Spotlight mode** | Full-screen focus on a speaking persona with animated chat bubbles |
| **Weakness report** | End-of-session analysis: fallacies, missed counters, score /100 |
| **Session persistence** | Turns and reports saved to PostgreSQL via Prisma |

---

## Architecture

The live debate runs over a **single persistent WebSocket** connection. HTTP is only used for health checks and fetching past sessions.

```mermaid
flowchart TB
  subgraph Browser["Browser (Next.js)"]
    Mic["Microphone + AudioWorklet"]
    UI["Arena UI + Transcript"]
    Speaker["Web Audio playback"]
  end

  subgraph API["API (Fastify :4000)"]
    WS["/ws/debate WebSocket"]
    Orch["SessionOrchestrator"]
  end

  subgraph External["External Services"]
    DG["Deepgram STT\nnova-3-general"]
    Claude["Anthropic Claude\nSonnet 4.6"]
    Silk["Silk TTS\nMulberry voices"]
  end

  subgraph Data["Data Layer"]
    PG["PostgreSQL\nPrisma"]
  end

  Mic -->|"audio_chunk (base64 PCM)"| WS
  UI <-->|"JSON messages"| WS
  WS --> Orch
  Orch -->|"linear16 @ 16kHz"| DG
  DG -->|"stt_partial / stt_final"| Orch
  Orch -->|"stream + parallel"| Claude
  Orch -->|"on-demand audio"| Silk
  Silk -->|"persona_audio_chunk"| Orch
  Orch --> Speaker
  Orch --> PG
```

### Design decisions

- **Server-side STT** — Audio is not transcribed in the browser. Chunks are streamed to the API, which forwards them to Deepgram. This keeps API keys off the client and gives consistent results across browsers.
- **WebSocket over REST** — Audio, partial transcripts, streaming LLM tokens, and TTS PCM chunks all flow over one connection without polling.
- **On-demand TTS** — Persona text is generated immediately; audio is only synthesized when the user clicks "Listen to [Persona]", saving TTS cost and latency.
- **Orchestrator pattern** — `SessionOrchestrator` owns the full lifecycle: Deepgram connection, turn buffers, parallel LLM calls, history, and DB writes.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Monorepo | [Turborepo](https://turbo.build) + [pnpm](https://pnpm.io) workspaces |
| Frontend | [Next.js 14](https://nextjs.org) (App Router), React 18, Tailwind CSS |
| API | [Fastify 5](https://fastify.dev), `@fastify/websocket` |
| STT | [Deepgram](https://deepgram.com) `nova-3-general` (streaming WebSocket) |
| LLM | [Anthropic Claude](https://anthropic.com) (`claude-sonnet-4-6` default) |
| TTS | [Silk API](https://silk-api.rumik.ai) (Mulberry model, per-persona voice descriptions) |
| Database | PostgreSQL 16 + [Prisma](https://prisma.io) |
| Infra (local) | Docker Compose (Postgres + Redis) |

---

## Repository Structure

```
argument-simulator/
├── apps/
│   ├── api/                    # Fastify WebSocket server + orchestrator
│   │   └── src/
│   │       ├── index.ts        # HTTP routes + /ws/debate
│   │       ├── orchestrator.ts # Debate session state machine
│   │       ├── llm.ts          # Claude streaming for personas
│   │       ├── analysis.ts     # End-of-session weakness report
│   │       └── env.ts          # Environment config
│   └── web/                    # Next.js frontend
│       ├── public/
│       │   ├── landing.mp4
│       │   └── audio-recorder-worklet.js   # Mic → 16kHz PCM
│       └── src/
│           ├── app/
│           │   ├── page.tsx    # Landing / topic entry
│           │   └── arena/      # Live debate UI
│           └── components/
│               ├── PersonaAvatar.tsx
│               └── DebateTranscript.tsx
├── packages/
│   ├── shared-types/           # ClientMessage, ServerMessage, PersonaId, etc.
│   ├── personas/               # Persona prompts, colors, Silk voice configs
│   ├── stt-client/             # Deepgram WebSocket wrapper + DNS fallback
│   ├── tts-client/             # Silk TTS streaming client
│   ├── db/                     # Prisma schema + client
│   ├── typescript-config/      # Shared tsconfig
│   └── eslint-config/
├── docker-compose.yml          # Postgres + Redis
├── .env.example
├── turbo.json
└── package.json
```

---

## Prerequisites

- **Node.js** ≥ 18 (Node 22 recommended)
- **pnpm** 9.x (`corepack enable && corepack prepare pnpm@9.0.0 --activate`)
- **Docker** (for PostgreSQL; Redis is provisioned but not required for core flow)
- API keys:
  - [Anthropic](https://console.anthropic.com) — Claude debate + analysis
  - [Deepgram](https://console.deepgram.com) — streaming STT
  - [Silk](https://silk-api.rumik.ai) — persona TTS

---

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url> argument-simulator
cd argument-simulator
pnpm install

# 2. Start Postgres (and Redis)
pnpm docker:up

# 3. Configure environment
cp .env.example .env
# Edit .env and fill in API keys (see Environment Variables below)

# 4. Push database schema
pnpm db:push

# 5. Run everything
pnpm dev
```

Open **http://localhost:3000**, enter a debate topic and your position, then enter the arena.

- **Web app:** http://localhost:3000  
- **API + WebSocket:** http://localhost:4000 / ws://localhost:4000/ws/debate  

---

## Environment Variables

Create a `.env` file at the **repository root**. The API loads it from `apps/api/src/env.ts`.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | ✅ | — | Anthropic API key for persona responses and weakness analysis |
| `ANTHROPIC_MODEL` | ❌ | `claude-sonnet-4-6` | Claude model ID |
| `ANTHROPIC_TIMEOUT_MS` | ❌ | — | Optional request timeout (if used) |
| `DEEPGRAM_API_KEY` | ✅ | — | Deepgram API key for live STT |
| `DEEPGRAM_WS_BASE` | ❌ | `wss://api.deepgram.com` | Deepgram WebSocket base URL. Use `wss://api.eu.deepgram.com` for EU or if DNS fails |
| `DEEPGRAM_MODEL` | ❌ | `nova-3-general` | Deepgram streaming model |
| `SILK_API_KEY` | ✅ | — | Silk TTS API key |
| `SILK_API_BASE` | ❌ | `https://silk-api.rumik.ai` | Silk API base URL |
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string, e.g. `postgresql://debate:debate@127.0.0.1:5432/debate_arena` |
| `REDIS_URL` | ❌ | `redis://localhost:6379` | Reserved for future use (Redis runs in Docker but is not wired into the orchestrator yet) |
| `API_PORT` | ❌ | `4000` | Fastify server port |
| `NEXT_PUBLIC_WS_URL` | ❌ | `ws://localhost:4000` | WebSocket URL exposed to the browser |
| `NEXT_PUBLIC_API_URL` | ❌ | `http://localhost:4000` | HTTP API URL for the browser |

---

## Running the Application

### Run all apps (recommended)

```bash
pnpm dev
```

Starts `apps/web` (port 3000) and `apps/api` (port 4000) via Turborepo.

### Run individually

```bash
pnpm --filter @debate/api dev
pnpm --filter web dev
```

### Database commands

```bash
pnpm docker:up          # Start Postgres + Redis
pnpm docker:down        # Stop containers
pnpm db:push            # Apply Prisma schema to DB
pnpm db:generate        # Regenerate Prisma client
```

### Build & typecheck

```bash
pnpm build
pnpm check-types
pnpm lint
pnpm format
```

---

## How a Debate Session Works

### 1. Landing page (`/`)

User enters:
- **Topic** — e.g. "Social media does more harm than good"
- **Position** — their opening argument (typed)

These are passed as query params to `/arena?topic=...&position=...`.

### 2. Session start

- Browser opens `WebSocket` → `ws://localhost:4000/ws/debate`
- Sends `{ type: "start_session", topic, userPosition }`
- API creates a `DebateSession` in Postgres, initializes Deepgram STT
- Client receives `session_started` then `stt_ready`

### 3. First spoken turn

- User clicks mic → browser captures audio via **AudioWorklet**
- PCM chunks sent as `{ type: "audio_chunk", data: "<base64>" }`
- Server forwards to Deepgram; client shows `stt_partial` / `stt_final` live
- User clicks **End Turn** → `{ type: "user_turn_end" }`
- API runs **all three personas in parallel** via Claude

### 4. Persona responses

- Each persona streams text: `persona_thinking` → `persona_text_chunk` → `persona_text_done`
- Client receives `personas_ready` with all three response texts
- User clicks **Listen to [Persona]** → `{ type: "request_persona_audio", persona }`
- API streams Silk TTS PCM back as `persona_audio_chunk` chunks

### 5. Next rounds

| Action | Client message | Server behavior |
|--------|----------------|-----------------|
| **Reply to All** | `answer_all` | Re-init STT; next turn triggers all 3 personas |
| **Reply to Professor** (etc.) | `answer_persona` | Re-init STT; next turn triggers **only that persona** with filtered 1-on-1 history |

### 6. End session

- User clicks **End & Analyze** → `{ type: "end_session" }`
- Claude generates a `WeaknessReport` (fallacies, missed counters, score)
- Report saved to DB; client receives `session_ended`

---

## WebSocket Protocol

**Endpoint:** `GET /ws/debate` (WebSocket upgrade)

All messages are JSON strings. Types are defined in `packages/shared-types/src/index.ts`.

### Client → Server

| Type | Payload | Description |
|------|---------|-------------|
| `start_session` | `{ topic, userPosition }` | Begin a new debate |
| `audio_chunk` | `{ data: string }` | Base64-encoded linear16 PCM @ 16 kHz |
| `user_turn_end` | — | Finalize STT and trigger persona round |
| `request_persona_audio` | `{ persona: PersonaId }` | Stream TTS for a persona |
| `answer_persona` | `{ persona: PersonaId }` | Enter 1-on-1 reply mode |
| `answer_all` | — | Enter reply-all mode |
| `interrupt` | — | Cancel in-flight generation/audio |
| `end_session` | — | End debate and generate report |

### Server → Client

| Type | Key fields | Description |
|------|------------|-------------|
| `session_started` | `sessionId` | DB session created |
| `stt_ready` | `replyTarget?` | Mic can start; optional persona for 1-on-1 mode |
| `stt_partial` | `text` | Interim transcript |
| `stt_final` | `text` | Final transcript segment |
| `persona_thinking` | `personaId` | Persona is generating |
| `persona_text_chunk` | `personaId`, `text` | Streaming LLM token |
| `persona_text_done` | `personaId`, `text` | Full persona response text |
| `personas_ready` | `responses`, `replyTarget?` | Round complete |
| `persona_audio_chunk` | `personaId`, `data` | Base64 PCM audio (24 kHz) |
| `persona_audio_done` | `personaId` | TTS stream finished |
| `session_ended` | `report` | Weakness report |
| `error` | `message` | Error string |

---

## HTTP Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | `{ status: "ok" }` |
| `GET` | `/sessions/:id` | Fetch session with turns + report (404 if missing) |

The live debate does **not** use REST — it uses WebSocket only.

---

## Database Schema

PostgreSQL via Prisma (`packages/db/prisma/schema.prisma`):

```
DebateSession
├── id, topic, userPosition
├── createdAt, endedAt
├── turns[]        → DebateTurn
└── report?        → WeaknessReport

DebateTurn
├── sessionId, turnIndex, speaker, text
└── startedAt, endedAt

WeaknessReport
├── summary, overallScore (0–100)
├── logicalFallacies      (JSON)
├── missedCounterarguments (JSON)
└── hesitationMoments     (JSON)
```

---

## AI Personas

Defined in `packages/personas/src/index.ts`:

| Persona | ID | Style | Voice (Silk) |
|---------|-----|-------|--------------|
| **Professor** | `professor` | Socratic, fallacy-spotting, academic | Deep gravelly British, slow |
| **Street Fighter** | `street_fighter` | Aggressive reframes, confrontational | Harsh raspy American, very fast |
| **Empath** | `empath` | Validate-then-dismantle, moral framing | Warm smooth American, slow |

Each persona has:
- A **system prompt** tuned for spoken 2–4 sentence replies
- A **Silk voice description** for TTS
- Optional **emotion tags** (`<sigh>`, `<angry>`, etc.) stripped before display

---

## Audio Pipeline

### Speech-to-text (input)

```
Browser mic (48 kHz typical)
  → AudioWorklet (linear interpolation → 16 kHz mono)
  → Int16 PCM chunks (~80 ms)
  → base64 over WebSocket
  → DeepgramStream (packages/stt-client)
  → wss://api.deepgram.com/v1/listen?model=nova-3-general&encoding=linear16&sample_rate=16000
  → stt_partial / stt_final back to client
```

**Deepgram settings:** `nova-3-general`, `en-US`, linear16 @ 16 kHz, interim results, smart formatting, endpointing 800 ms.

**DNS fallback:** Custom lookup in `stt-client` falls back to Google/Cloudflare DNS if corporate/campus DNS fails.

### Text-to-speech (output)

```
Persona text (with Silk tags)
  → SilkClient.streamSpeech()
  → POST /v1/tts/ws-connect → WebSocket stream
  → PCM chunks @ 24 kHz
  → persona_audio_chunk over WebSocket
  → Browser Web Audio API playback
```

TTS is **on-demand** — triggered only when the user clicks "Listen".

---

## Reply Modes & Transcript Threads

The arena supports two reply modes after the first persona round:

| Mode | Trigger | LLM behavior | Transcript thread |
|------|---------|--------------|-------------------|
| **Reply to All** | "Reply to All" button | All 3 personas respond in parallel | `Round N — You vs All Opponents` |
| **1-on-1** | "Reply to [Persona]" button | Only that persona responds; history filtered to user + that persona | `You ↔ Professor` (etc.) |

The transcript panel (`DebateTranscript`) shows:
- **Opening Statement** — typed position from landing page
- **All-opponent rounds** — user turn + all persona replies
- **Direct threads** — separate card per persona for 1-on-1 exchanges

When replying to a specific character, the transcript **filters** to show opening + all rounds + that character's direct thread.

---

## Package Reference

| Package | Name | Purpose |
|---------|------|---------|
| `apps/web` | `web` | Next.js UI — landing, arena, transcript, mic, audio playback |
| `apps/api` | `@debate/api` | Fastify server, WebSocket handler, orchestrator |
| `packages/shared-types` | `@debate/shared-types` | Shared TypeScript types for WS messages |
| `packages/personas` | `@debate/personas` | Persona definitions, prompts, analysis prompt |
| `packages/stt-client` | `@debate/stt-client` | Deepgram streaming WebSocket client |
| `packages/tts-client` | `@debate/tts-client` | Silk TTS streaming client |
| `packages/db` | `@debate/db` | Prisma client + schema |

---

## Development

### Adding a new persona

1. Add ID to `PersonaId` in `packages/shared-types`
2. Add definition in `packages/personas/src/index.ts` (prompt, color, Silk voice)
3. Update `PERSONA_ORDER`, UI arrays in `apps/web`, and Prisma if needed

### Changing the STT model

Set `DEEPGRAM_MODEL` in `.env` (default: `nova-3-general`).

### Changing the LLM model

Set `ANTHROPIC_MODEL` in `.env` (default: `claude-sonnet-4-6`).

### Type safety across apps

WS message types live in `@debate/shared-types` and are imported by both `apps/api` and `apps/web` — change once, both sides stay in sync.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---------|--------------|-----|
| `ENOTFOUND api.deepgram.com` | Corporate/campus DNS | Set `DEEPGRAM_WS_BASE=wss://api.eu.deepgram.com` or use mobile hotspot |
| `Invalid IP address: undefined` | Custom DNS lookup callback format | Ensure latest `stt-client` (handles `all: true` lookup) |
| `Speech recognition error` on connect | Missing/invalid `DEEPGRAM_API_KEY` | Check `.env` at repo root |
| No mic / STT not ready | Deepgram not connected yet | Wait for `stt_ready` before speaking; check API logs |
| Bad transcripts | Mic picking up speaker audio | Use headphones; echo cancellation is enabled in getUserMedia |
| `Failed to start session` | Postgres not running | Run `pnpm docker:up` and `pnpm db:push` |
| WebSocket connection failed | API not running or wrong URL | Verify `NEXT_PUBLIC_WS_URL=ws://localhost:4000` and API on port 4000 |
| No persona audio | Silk API key or voice config | Check `SILK_API_KEY` and API logs for TTS errors |

### Useful log markers (API terminal)

```
✅ Deepgram STT ready — mic live
✅ Mic audio streaming
✅ STT final segment
✅ PARALLEL LLM ROUND        (reply to all)
✅ 1-ON-1 LLM — PROFESSOR    (reply to one persona)
✅ PERSONAS READY
```

---

## Scripts Reference

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start web + api in dev mode |
| `pnpm build` | Production build (Turborepo) |
| `pnpm check-types` | TypeScript check all packages |
| `pnpm lint` | ESLint all packages |
| `pnpm format` | Prettier format |
| `pnpm docker:up` | Start Postgres + Redis |
| `pnpm docker:down` | Stop containers |
| `pnpm db:push` | Sync Prisma schema to database |
| `pnpm db:generate` | Regenerate Prisma client |

---

## License

Private / hackathon project. See repository for license terms.

---

## Demo talking point

> *"The entire live debate runs over one WebSocket — the browser streams raw mic audio to our API, which forwards it to Deepgram for real-time transcription, then Claude generates persona responses, and Silk synthesizes voices on demand when you click listen."*
