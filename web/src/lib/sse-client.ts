/**
 * Minimal Server-Sent-Events reader over `fetch` (EventSource only supports
 * GET, and we need POST + custom headers). Dependency-free so the widget
 * bundle can share it.
 */
export type SseMessage = { event: string; data: string };

export async function readSse(
  response: Response,
  onMessage: (msg: SseMessage) => void,
  signal?: AbortSignal,
): Promise<void> {
  if (!response.body) throw new Error("Response has no body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const flushBlock = (block: string) => {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
    }
    if (dataLines.length) onMessage({ event, data: dataLines.join("\n") });
  };

  while (true) {
    if (signal?.aborted) {
      await reader.cancel();
      return;
    }
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      if (block.trim()) flushBlock(block);
    }
  }
  if (buffer.trim()) flushBlock(buffer);
}

export type ChatCitation = {
  chunkId: string;
  sourceId: string;
  sourceName: string;
  score: number;
  excerpt: string;
  page?: number;
  /** The whole passage; only the playground gets it. */
  content?: string;
};

export type ChatStreamHandlers = {
  onMeta?: (meta: { conversationId: string; userMessageId: string }) => void;
  onCitations?: (citations: ChatCitation[]) => void;
  onDelta?: (text: string) => void;
  onHandoff?: (reason?: string) => void;
  onDone?: (info: { messageId: string | null }) => void;
  onError?: (message: string) => void;
};

/** Sends a chat message and dispatches the typed stream events. */
export async function streamChat(
  url: string,
  body: Record<string, unknown>,
  handlers: ChatStreamHandlers,
  init: { headers?: Record<string, string>; signal?: AbortSignal } = {},
) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
    body: JSON.stringify(body),
    signal: init.signal,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error) message = j.error;
    } catch {}
    handlers.onError?.(message);
    return;
  }
  await readSse(
    res,
    ({ event, data }) => {
      const parsed = safeJson(data);
      switch (event) {
        case "meta":
          handlers.onMeta?.(parsed);
          break;
        case "citations":
          handlers.onCitations?.(parsed ?? []);
          break;
        case "delta":
          handlers.onDelta?.(parsed?.text ?? "");
          break;
        case "handoff":
          handlers.onHandoff?.(parsed?.reason);
          break;
        case "done":
          handlers.onDone?.(parsed ?? { messageId: null });
          break;
        case "error":
          handlers.onError?.(parsed?.message ?? "Unknown error");
          break;
      }
    },
    init.signal,
  );
}

function safeJson(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
