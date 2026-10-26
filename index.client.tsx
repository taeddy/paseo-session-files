import type { PluginButtonRegistration, PluginClientContext } from "@getpaseo/plugin/client";
import { PANEL_ID, SessionFilesPanel } from "./client/panel";
import { createFilesPopover } from "./client/popover";
import { listSessionFiles } from "./shared/files";

const RUNNING_REFRESH_MS = 5000;
const MAX_CONCURRENT_REFRESHES = 2;

interface ObservedAgent {
  id: string;
  workspaceId?: string | null;
  status?: string;
}

interface PillState {
  registration: PluginButtonRegistration;
  status: string | undefined;
  refreshedAt: number;
}

export default function contribute(client: PluginClientContext) {
  const removePanel = client.addAgentPanel({
    id: PANEL_ID,
    title: "Session files",
    icon: "Files",
    Component: SessionFilesPanel,
  });
  const FilesPopover = createFilesPopover((workspaceId, agentId) =>
    client.openPanel(PANEL_ID, { workspaceId, agentId }),
  );

  const pills = new Map<string, PillState>();
  const lifetime = new AbortController();
  const queue: string[] = [];
  let active = 0;

  const pump = () => {
    while (active < MAX_CONCURRENT_REFRESHES && queue.length > 0) {
      const agentId = queue.shift()!;
      active += 1;
      client
        .rpc(listSessionFiles, { agentId })
        .then(({ files }) => {
          pills.get(agentId)?.registration.update({
            label: `Files ${files.length}`,
            visible: files.length > 0,
          });
        })
        .catch((error) => {
          if (!lifetime.signal.aborted) console.error("Session files refresh failed", agentId, error);
        })
        .finally(() => {
          active -= 1;
          pump();
        });
    }
  };

  const refresh = (agentId: string) => {
    const pill = pills.get(agentId);
    if (pill) pill.refreshedAt = Date.now();
    if (!queue.includes(agentId)) queue.push(agentId);
    pump();
  };

  const observe = (agent: ObservedAgent) => {
    if (lifetime.signal.aborted || !agent.workspaceId) return;
    const existing = pills.get(agent.id);
    if (existing) {
      const turnEnded = existing.status === "running" && agent.status !== "running";
      const stale = agent.status === "running" && Date.now() - existing.refreshedAt > RUNNING_REFRESH_MS;
      existing.status = agent.status;
      if (turnEnded || stale) refresh(agent.id);
      return;
    }
    const registration = client.addComposerPill({
      id: "session-files",
      workspaceId: agent.workspaceId,
      agentId: agent.id,
      button: {
        title: "Files created or modified in this session",
        icon: "Files",
        label: "Files",
        visible: false,
        behavior: { kind: "popover", Content: FilesPopover },
      },
    });
    pills.set(agent.id, { registration, status: agent.status, refreshedAt: 0 });
    refresh(agent.id);
  };

  const forget = (agentId: string) => {
    pills.get(agentId)?.registration.remove();
    pills.delete(agentId);
  };

  const removeAll = () => {
    for (const agentId of [...pills.keys()]) forget(agentId);
    queue.length = 0;
  };

  // An owned list subscription delivers existing agents, then updates, and a fresh snapshot after a reconnect.
  void client.paseo.agents
    .list({ subscribe: {}, signal: lifetime.signal })
    .then(({ subscription }) => {
      subscription.subscribe({
        snapshot: ({ entries }) => {
          removeAll();
          for (const { agent } of entries) observe(agent);
        },
        update: (message) => {
          if (message.type !== "agent_update") return;
          const update = message.payload;
          if (update.kind === "upsert") return observe(update.agent);
          forget(update.agentId);
        },
      });
      return undefined;
    })
    .catch((error) => {
      if (!lifetime.signal.aborted) console.error("Agent observation failed", error);
    });

  return () => {
    lifetime.abort();
    removeAll();
    removePanel();
  };
}
