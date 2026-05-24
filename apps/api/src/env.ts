import { config } from "dotenv";
import dns from "node:dns";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "../../../.env") });

// Avoid IPv6-first lookup issues on some Windows networks.
dns.setDefaultResultOrder("ipv4first");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  ANTHROPIC_API_KEY: requireEnv("ANTHROPIC_API_KEY"),
  ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6",
  SILK_API_KEY: requireEnv("SILK_API_KEY"),
  SILK_API_BASE: process.env.SILK_API_BASE ?? "https://silk-api.rumik.ai",
  DEEPGRAM_API_KEY: requireEnv("DEEPGRAM_API_KEY"),
  DEEPGRAM_WS_BASE: process.env.DEEPGRAM_WS_BASE ?? "wss://api.deepgram.com",
  DEEPGRAM_MODEL: process.env.DEEPGRAM_MODEL ?? "nova-3-general",
  DATABASE_URL: requireEnv("DATABASE_URL"),
  REDIS_URL: process.env.REDIS_URL ?? "redis://localhost:6379",
  API_PORT: Number(process.env.API_PORT ?? 4000),
} as const;
