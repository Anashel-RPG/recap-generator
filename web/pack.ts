import { LARGEST } from "../src/counts";
import { upTo } from "../src/small";

export async function unpack(packed: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(packed.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  return JSON.parse((await upTo(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")), LARGEST)) ?? "");
}
