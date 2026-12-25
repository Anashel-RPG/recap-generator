export async function upTo(stream: ReadableStream<Uint8Array> | null, most: number): Promise<string | null> {
  if (!stream) return "";
  const [reader, decoder] = [stream.getReader(), new TextDecoder()];
  let [text, size] = ["", 0];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > most) {
      void reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
