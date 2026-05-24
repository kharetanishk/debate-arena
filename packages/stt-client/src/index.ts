import dns from "node:dns";
import type { LookupFunction } from "node:net";
import WebSocket from "ws";

export interface DeepgramStreamOptions {
  apiKey: string;
  baseUrl?: string;
  model?: string;
  language?: string;
  sampleRate?: number;
  encoding?: string;
  channels?: number;
  interimResults?: boolean;
  punctuate?: boolean;
  smartFormat?: boolean;
  endpointingMs?: number;
  utteranceEndMs?: number;
}

export interface DeepgramStreamCallbacks {
  onPartial?: (text: string) => void;
  onFinal?: (text: string) => void;
  onSpeechEnd?: () => void;
  onError?: (error: Error) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

function toError(err: unknown): Error {
  if (err instanceof Error) return err;
  if (typeof err === "object" && err !== null) {
    const record = err as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) {
      return new Error(record.message);
    }
    if (typeof record.err_msg === "string" && record.err_msg) {
      return new Error(record.err_msg);
    }
  }
  return new Error("Deepgram WebSocket error");
}

function finishLookup(
  cb: (
    err: NodeJS.ErrnoException | null,
    address?: string | dns.LookupAddress[],
    family?: number,
  ) => void,
  all: boolean,
  ip: string,
): void {
  if (all) {
    cb(null, [{ address: ip, family: 4 }]);
    return;
  }
  cb(null, ip, 4);
}

/** Prefer IPv4; fall back to public DNS if the system resolver fails. */
const lookupWithFallback: LookupFunction = (hostname, options, callback) => {
  let cb = callback;
  let all = false;
  let opts: dns.LookupOneOptions = { family: 4, all: false };

  if (typeof options === "function") {
    cb = options;
  } else if (typeof options === "number") {
    opts = { family: options, all: false };
  } else if (options) {
    all = Boolean(options.all);
    opts = { ...options, family: 4, all: false };
  }

  if (!cb) return;

  const done = cb as (
    err: NodeJS.ErrnoException | null,
    address?: string | dns.LookupAddress[],
    family?: number,
  ) => void;

  dns.lookup(hostname, opts, (err, address) => {
    if (!err && address) {
      finishLookup(done, all, address);
      return;
    }

    const resolver = new dns.Resolver();
    resolver.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
    resolver.resolve4(hostname, (resolveErr, addresses) => {
      const ip = addresses?.[0];
      if (!resolveErr && ip) {
        finishLookup(done, all, ip);
        return;
      }
      const lookupErr = new Error(
        resolveErr?.message ??
          err?.message ??
          `Could not resolve ${hostname}. Check internet/DNS or set DEEPGRAM_WS_BASE.`,
      ) as NodeJS.ErrnoException;
      lookupErr.code = resolveErr?.code ?? err?.code ?? "ENOTFOUND";
      if (all) {
        done(lookupErr, []);
        return;
      }
      done(lookupErr, "", 0);
    });
  });
};

function buildListenUrl(options: DeepgramStreamOptions): string {
  const base = (options.baseUrl ?? "wss://api.deepgram.com").replace(/\/$/, "");
  const params = new URLSearchParams({
    model: options.model ?? "nova-3-general",
    language: options.language ?? "en-US",
    encoding: options.encoding ?? "linear16",
    sample_rate: String(options.sampleRate ?? 16000),
    channels: String(options.channels ?? 1),
    interim_results: String(options.interimResults ?? true),
    punctuate: String(options.punctuate ?? true),
    smart_format: String(options.smartFormat ?? true),
    endpointing: String(options.endpointingMs ?? 500),
    utterance_end_ms: String(options.utteranceEndMs ?? 1500),
    vad_events: "true",
  });
  return `${base}/v1/listen?${params.toString()}`;
}

export class DeepgramStream {
  private ws: WebSocket | null = null;
  private destroyed = false;

  constructor(
    options: DeepgramStreamOptions,
    callbacks: DeepgramStreamCallbacks = {},
  ) {
    const url = buildListenUrl(options);
    this.ws = new WebSocket(url, {
      headers: { Authorization: `Token ${options.apiKey}` },
      lookup: lookupWithFallback,
    });

    this.ws.on("open", () => {
      if (this.destroyed) return;
      callbacks.onOpen?.();
    });

    this.ws.on("message", (data) => {
      if (this.destroyed) return;
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: string;
          is_final?: boolean;
          err_msg?: string;
          message?: string;
          channel?: { alternatives?: { transcript?: string }[] };
        };

        if (msg.type === "Results") {
          const text = msg.channel?.alternatives?.[0]?.transcript?.trim();
          if (!text) return;
          if (msg.is_final) {
            callbacks.onFinal?.(text);
          } else {
            callbacks.onPartial?.(text);
          }
          return;
        }

        if (msg.type === "UtteranceEnd") {
          callbacks.onSpeechEnd?.();
          return;
        }

        if (msg.type === "Error" || msg.err_msg) {
          callbacks.onError?.(
            new Error(msg.err_msg ?? msg.message ?? "Deepgram stream error"),
          );
        }
      } catch (err) {
        callbacks.onError?.(toError(err));
      }
    });

    this.ws.on("error", (err) => {
      if (this.destroyed) return;
      callbacks.onError?.(toError(err));
    });

    this.ws.on("close", () => {
      if (this.destroyed) return;
      callbacks.onClose?.();
    });
  }

  sendAudio(chunk: Buffer): void {
    if (this.destroyed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    this.ws.send(chunk);
  }

  keepAlive(): void {
    if (this.destroyed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    this.ws.send(JSON.stringify({ type: "KeepAlive" }));
  }

  finalize(): void {
    if (this.destroyed || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }
    this.ws.send(JSON.stringify({ type: "Finalize" }));
  }

  finish(): void {
    this.destroyed = true;
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "CloseStream" }));
      }
      ws.close();
    } catch {
      // ignore
    }
  }
}
