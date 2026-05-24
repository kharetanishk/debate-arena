import WebSocket from "ws";
import type { SilkVoiceConfig } from "@debate/shared-types";

interface SilkClientOptions {
  apiKey: string;
  baseUrl?: string;
}

export interface StreamSpeechOptions {
  text: string;
  voice: SilkVoiceConfig;
  temperature?: number;
  top_p?: number;
  top_k?: number;
  repetition_penalty?: number;
  max_new_tokens?: number;
}

export class SilkClient {
  private apiKey: string;
  private baseUrl: string;

  constructor({ apiKey, baseUrl = "https://silk-api.rumik.ai" }: SilkClientOptions) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  async *streamSpeech(opts: StreamSpeechOptions): AsyncGenerator<Buffer> {
    const { voice } = opts;
    const text = opts.text;

    const connectRes = await fetch(`${this.baseUrl}/v1/tts/ws-connect`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: voice.model, text }),
    });

    if (!connectRes.ok) {
      const body = await connectRes.text().catch(() => "");
      throw new Error(`Silk ws-connect failed: ${connectRes.status} ${body}`);
    }

    const { ws_url, token } = (await connectRes.json()) as {
      ws_url: string;
      token: string;
    };

    yield* this._streamFromWs(ws_url, token, text, voice);
  }

  private async *_streamFromWs(
    wsUrl: string,
    token: string,
    text: string,
    voice: SilkVoiceConfig,
  ): AsyncGenerator<Buffer> {
    const chunks: Buffer[] = [];
    let done = false;
    let error: Error | null = null;
    let resolve: (() => void) | null = null;

    const ws = new WebSocket(`${wsUrl}?token=${encodeURIComponent(token)}`);

    ws.on("open", () => {
      const frame: Record<string, unknown> = {
        text,
        temperature: 0.6,
        top_p: 0.95,
        top_k: 50,
        repetition_penalty: 1.2,
        max_new_tokens: 2048,
      };
      if (voice.model === "mulberry" && voice.description) {
        frame.description = voice.description;
      }
      ws.send(JSON.stringify(frame));
    });

    ws.on("message", (data: WebSocket.RawData, isBinary: boolean) => {
      if (isBinary) {
        chunks.push(Buffer.from(data as Buffer));
      } else {
        const str = data.toString();
        try {
          const msg = JSON.parse(str) as { type?: string; error?: string };
          if (msg.type === "done") {
            done = true;
          } else if (msg.error) {
            error = new Error(`Silk error: ${msg.error}`);
            done = true;
          }
        } catch {
          // non-JSON text frame, ignore
        }
      }
      resolve?.();
      resolve = null;
    });

    ws.on("error", (err: Error) => {
      error = err;
      done = true;
      resolve?.();
      resolve = null;
    });

    ws.on("close", () => {
      done = true;
      resolve?.();
      resolve = null;
    });

    await new Promise<void>((r) => {
      if (ws.readyState === WebSocket.OPEN) {
        r();
        return;
      }
      ws.once("open", r);
      ws.once("error", r);
    });

    while (!done || chunks.length > 0) {
      if (chunks.length > 0) {
        yield chunks.shift()!;
      } else if (!done) {
        await new Promise<void>((r) => {
          resolve = r;
        });
      }
    }

    if (error) throw error;

    try {
      ws.close();
    } catch {
      // ignore
    }
  }

  async synthesize(opts: StreamSpeechOptions): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of this.streamSpeech(opts)) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
}
