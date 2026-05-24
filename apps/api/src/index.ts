import Fastify from "fastify";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import "./env.js";
import { prisma } from "@debate/db";
import { env } from "./env.js";
import { SessionOrchestrator } from "./orchestrator.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(websocket);

app.get("/health", async () => ({ status: "ok" }));

app.get<{ Params: { id: string } }>("/sessions/:id", async (request, reply) => {
  const session = await prisma.debateSession.findUnique({
    where: { id: request.params.id },
    include: {
      turns: { orderBy: { turnIndex: "asc" } },
      report: true,
    },
  });

  if (!session) {
    return reply.status(404).send({ error: "Session not found" });
  }

  return session;
});

app.register(async (fastify) => {
  fastify.get("/ws/debate", { websocket: true }, (socket) => {
    const orchestrator = new SessionOrchestrator(socket);

    socket.on("message", (raw) => {
      orchestrator.handleMessage(raw.toString()).catch((err) => {
        socket.send(JSON.stringify({
          type: "error",
          message: err instanceof Error ? err.message : String(err)
        }));
      });
    });

    socket.on("close", () => {
      orchestrator.dispose();
    });
  });
});

try {
  await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
  console.log(`API listening on port ${env.API_PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
