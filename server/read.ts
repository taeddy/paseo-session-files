import { open, stat } from "node:fs/promises";

const MAX_BYTES = 200 * 1024;

export async function readPreview(path: string) {
  let size: number;
  try {
    size = (await stat(path)).size;
  } catch {
    return { status: "missing" as const };
  }
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(Math.min(size, MAX_BYTES));
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const bytes = buffer.subarray(0, bytesRead);
    if (bytes.includes(0)) return { status: "binary" as const };
    return { status: "text" as const, text: bytes.toString("utf8"), truncated: size > MAX_BYTES };
  } finally {
    await handle.close();
  }
}
