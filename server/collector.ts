import type { PaseoApi } from "@getpaseo/client";
import type { AgentTimelineItem } from "@getpaseo/protocol/agent-types";
import { existsSync } from "node:fs";
import { isAbsolute, relative, resolve } from "node:path";
import type { SessionFile } from "../shared/files";

const PAGE_LIMIT = 200;
const MAX_PAGES = 100;

type Timeline = ReturnType<PaseoApi["agents"]["ref"]>["timeline"];
type Page = Awaited<ReturnType<Timeline["refetch"]>>;
type Cursor = NonNullable<Page["endCursor"]>;

interface FileCall {
  path: string;
  type: "edit" | "write";
  status: string;
  timestamp: string;
}

interface AgentState {
  epoch: string;
  endCursor: Cursor | null;
  cwd: string;
  // Keyed by callId so a later failed or canceled update replaces the running entry.
  calls: Map<string, FileCall>;
}

const states = new Map<string, AgentState>();
const inFlight = new Map<string, Promise<AgentState>>();

export function forgetAgent(agentId: string): void {
  states.delete(agentId);
}

export async function listFiles(paseo: PaseoApi, agentId: string): Promise<SessionFile[]> {
  return summarize(await collect(paseo, agentId));
}

export async function isSessionFile(paseo: PaseoApi, agentId: string, path: string): Promise<boolean> {
  const state = await collect(paseo, agentId);
  const key = pathKey(path);
  for (const call of state.calls.values()) {
    if (pathKey(call.path) === key) return true;
  }
  return false;
}

function collect(paseo: PaseoApi, agentId: string): Promise<AgentState> {
  const pending = inFlight.get(agentId);
  if (pending) return pending;
  const run = sync(paseo, agentId).finally(() => inFlight.delete(agentId));
  inFlight.set(agentId, run);
  return run;
}

async function sync(paseo: PaseoApi, agentId: string): Promise<AgentState> {
  const state = states.get(agentId);
  if (!state?.endCursor) return rebuild(paseo, agentId);
  const timeline = paseo.agents.ref(agentId).timeline;
  const pages: Page[] = [];
  let cursor: Cursor = state.endCursor;
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = await timeline.refetch({ direction: "after", cursor, limit: PAGE_LIMIT });
    if (page.epoch !== state.epoch || page.reset || page.staleCursor || page.gap) {
      return rebuild(paseo, agentId);
    }
    pages.push(page);
    if (!page.hasNewer || !page.endCursor) break;
    cursor = page.endCursor;
  }
  for (const page of pages) apply(state, page);
  return state;
}

async function rebuild(paseo: PaseoApi, agentId: string): Promise<AgentState> {
  const timeline = paseo.agents.ref(agentId).timeline;
  const newest = await timeline.refetch({ direction: "tail", limit: PAGE_LIMIT });
  const pages: Page[] = [newest];
  let page = newest;
  for (let i = 1; i < MAX_PAGES && page.hasOlder && page.startCursor; i++) {
    page = await timeline.refetch({ direction: "before", cursor: page.startCursor, limit: PAGE_LIMIT });
    pages.push(page);
  }
  const state: AgentState = {
    epoch: newest.epoch,
    endCursor: null,
    cwd: newest.agent?.cwd ?? process.cwd(),
    calls: new Map(),
  };
  for (const older of pages.reverse()) apply(state, older);
  state.endCursor = newest.endCursor;
  states.set(agentId, state);
  return state;
}

function apply(state: AgentState, page: Page): void {
  if (page.agent?.cwd) state.cwd = page.agent.cwd;
  for (const entry of page.entries) {
    const item: AgentTimelineItem = entry.item;
    if (item.type !== "tool_call") continue;
    const detail = item.detail;
    if (detail.type !== "edit" && detail.type !== "write") continue;
    if (!detail.filePath) continue;
    state.calls.set(item.callId, {
      path: resolve(state.cwd, detail.filePath),
      type: detail.type,
      status: item.status,
      timestamp: entry.timestamp,
    });
  }
  if (page.endCursor) state.endCursor = page.endCursor;
}

function summarize(state: AgentState): SessionFile[] {
  const files = new Map<string, SessionFile>();
  for (const call of state.calls.values()) {
    if (call.status === "failed" || call.status === "canceled") continue;
    const key = pathKey(call.path);
    const existing = files.get(key);
    if (existing) {
      existing.edits += 1;
      if (call.timestamp > existing.lastChangedAt) existing.lastChangedAt = call.timestamp;
      continue;
    }
    files.set(key, {
      path: call.path,
      displayPath: displayPath(state.cwd, call.path),
      // The first operation decides: a file the session first wrote whole counts as created.
      change: call.type === "write" ? "created" : "modified",
      edits: 1,
      lastChangedAt: call.timestamp,
      exists: existsSync(call.path),
    });
  }
  return [...files.values()].sort((a, b) => b.lastChangedAt.localeCompare(a.lastChangedAt));
}

function displayPath(cwd: string, path: string): string {
  const rel = relative(cwd, path);
  return rel && !rel.startsWith("..") && !isAbsolute(rel) ? rel : path;
}

function pathKey(path: string): string {
  const normalized = resolve(path);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}
