import type { AgentEvent } from "@/lib/agent/events";

/** Streams AgentEvents as NDJSON. Errors become a terminal `error` event, never a fake success. */
export function ndjsonResponse(run: (emit: (event: AgentEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: AgentEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        await run(emit);
      } catch (error) {
        emit({ type: "error", code: "internal_error", message: error instanceof Error ? error.message.slice(0, 200) : "Unexpected error" });
      } finally {
        emit({ type: "done" });
        controller.close();
      }
    },
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
