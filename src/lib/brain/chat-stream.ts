/** A terminal event completes the request; transport cleanup cannot undo it. */
export async function consumeChatStream(
  body: ReadableStream<Uint8Array>,
  onFrame: (frame: string) => void,
) {
  const reader = body.getReader(), decoder = new TextDecoder();
  let buffer = "", bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw Error("INCOMPLETE_CHAT_STREAM");
      bytes += value.length;
      if (bytes > 100000) throw Error("CHAT_STREAM_BUDGET");
      buffer += decoder.decode(value, { stream: true });
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const frame = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        const event = JSON.parse(frame);
        if (!event || !["progress", "result", "limit", "error"].includes(event.type)) throw Error("INVALID_CHAT_EVENT");
        onFrame(frame);
        if (event.type !== "progress") return;
      }
    }
  } finally {
    // A closed/disconnected stream can reject cancellation after a valid result.
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
