import type { PluginServerContext } from "@getpaseo/plugin/server";
import { forgetAgent, isSessionFile, listFiles } from "./server/collector";
import { readPreview } from "./server/read";
import { listSessionFiles, readSessionFile } from "./shared/files";

export default function contribute(server: PluginServerContext) {
  server.handle(listSessionFiles, async ({ agentId }, { paseo }) => ({
    files: await listFiles(paseo, agentId),
  }));
  server.handle(readSessionFile, async ({ agentId, path }, { paseo }) => {
    // Only files this session touched are readable through this RPC.
    if (!(await isSessionFile(paseo, agentId, path))) throw new Error("Not a file from this session");
    return readPreview(path);
  });
  server.on("agent.archived", ({ agent }) => forgetAgent(agent.id));
  server.on("agent.closed", ({ agent }) => forgetAgent(agent.id));
  return () => {};
}
