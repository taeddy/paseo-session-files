import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const sessionFileSchema = z.object({
  path: z.string(),
  displayPath: z.string(),
  change: z.enum(["created", "modified"]),
  edits: z.number(),
  lastChangedAt: z.string(),
  exists: z.boolean(),
});

export type SessionFile = z.infer<typeof sessionFileSchema>;

export const listSessionFiles = defineRpc({
  name: "session-files.list",
  input: z.object({ agentId: z.string() }),
  output: z.object({ files: z.array(sessionFileSchema) }),
});

export const readSessionFile = defineRpc({
  name: "session-files.read",
  input: z.object({ agentId: z.string(), path: z.string() }),
  output: z.discriminatedUnion("status", [
    z.object({ status: z.literal("text"), text: z.string(), truncated: z.boolean() }),
    z.object({ status: z.literal("binary") }),
    z.object({ status: z.literal("missing") }),
  ]),
});
