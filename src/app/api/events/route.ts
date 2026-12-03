import { getCurrentUser } from "@/lib/auth";
import { workspaceEvents } from "@/lib/events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const send = (message: string) => {
        if (!open) return;
        try { controller.enqueue(encoder.encode(message)); }
        catch { cleanup(); }
      };
      const onChange = () => send(`event: workspace\ndata: ${Date.now()}\n\n`);
      const heartbeat = setInterval(() => send(": keepalive\n\n"), 25000);
      cleanup = () => {
        if (!open) return;
        open = false;
        clearInterval(heartbeat);
        workspaceEvents.off("change", onChange);
        request.signal.removeEventListener("abort", cleanup);
        try { controller.close(); } catch { /* Connection already closed. */ }
      };
      workspaceEvents.on("change", onChange);
      request.signal.addEventListener("abort", cleanup, { once: true });
      send("event: connected\ndata: ok\n\n");
    },
    cancel() { cleanup(); },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
