import type { PluginAgentPanelProps } from "@getpaseo/plugin/client";
import { useAgent, useRpc } from "@getpaseo/plugin/client";
import { copyText, ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, ScrollView as HorizontalScroll, Text, View } from "react-native";
import { listSessionFiles, readSessionFile, type SessionFile } from "../shared/files";
import { FileList } from "./file-list";

export const PANEL_ID = "session-files";

export function SessionFilesPanel({ theme, layout, params }: PluginAgentPanelProps) {
  const { agentId } = params;
  const files = useSessionFiles(agentId);
  const [selected, setSelected] = useState<SessionFile | null>(null);
  const styles = useMemo(
    () => ({
      screen: {
        flex: 1,
        padding: layout.compact ? 12 : 16,
        gap: 12,
        backgroundColor: theme.colors.surface0,
      },
      header: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
      title: { flex: 1, color: theme.colors.foreground, fontSize: 15, fontWeight: "600" as const },
      muted: { color: theme.colors.foregroundMuted, fontSize: 13 },
    }),
    [theme, layout.compact],
  );
  const list = files.data?.files ?? [];
  const created = list.filter((file) => file.change === "created").length;
  return (
    <ScrollView style={{ backgroundColor: theme.colors.surface0 }} contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Session files</Text>
        <Text style={styles.muted}>
          {created} created · {list.length - created} modified
        </Text>
      </View>
      {files.isPending ? <Text style={styles.muted}>Loading…</Text> : null}
      {files.isError ? <Text style={{ color: theme.colors.statusDanger }}>{String(files.error)}</Text> : null}
      {files.isSuccess && list.length === 0 ? (
        <Text style={styles.muted}>This session has not created or modified any files yet.</Text>
      ) : null}
      <FileList
        theme={theme}
        files={list}
        selectedPath={selected?.path}
        onPressFile={(file) => setSelected(selected?.path === file.path ? null : file)}
      />
      {selected ? <FilePreview agentId={agentId} file={selected} theme={theme} /> : null}
    </ScrollView>
  );
}

export function useSessionFiles(agentId: string) {
  const list = useRpc(listSessionFiles);
  const status = useAgent(agentId, (agent) => agent.status);
  const query = useQuery({
    queryKey: ["session-files", agentId],
    queryFn: () => list({ agentId }),
    refetchInterval: status === "running" ? 3000 : false,
  });
  const { refetch } = query;
  // Pick up the last edits of a turn as soon as it ends.
  useEffect(() => {
    void refetch();
  }, [status, refetch]);
  return query;
}

function FilePreview({
  agentId,
  file,
  theme,
}: {
  agentId: string;
  file: SessionFile;
  theme: PluginAgentPanelProps["theme"];
}) {
  const read = useRpc(readSessionFile);
  const preview = useQuery({
    queryKey: ["session-file", agentId, file.path, file.lastChangedAt],
    queryFn: () => read({ agentId, path: file.path }),
  });
  const styles = useMemo(
    () => ({
      box: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 8,
        backgroundColor: theme.colors.surface1,
      },
      bar: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        padding: 8,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
      },
      path: { flex: 1, color: theme.colors.foregroundMuted, fontSize: 12 },
      action: { color: theme.colors.accent, fontSize: 12 },
      code: {
        color: theme.colors.foreground,
        fontSize: 12,
        padding: 10,
        fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
      },
      muted: { color: theme.colors.foregroundMuted, fontSize: 12, padding: 10 },
    }),
    [theme],
  );
  const data = preview.data;
  return (
    <View style={styles.box}>
      <View style={styles.bar}>
        <Text style={styles.path} numberOfLines={1}>
          {file.path}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy file path"
          onPress={() => void copyText(file.path)}
        >
          <Text style={styles.action}>Copy path</Text>
        </Pressable>
      </View>
      {preview.isPending ? <Text style={styles.muted}>Loading…</Text> : null}
      {preview.isError ? <Text style={styles.muted}>{String(preview.error)}</Text> : null}
      {data?.status === "missing" ? <Text style={styles.muted}>File no longer exists.</Text> : null}
      {data?.status === "binary" ? <Text style={styles.muted}>Binary file, no preview.</Text> : null}
      {data?.status === "text" ? (
        <HorizontalScroll horizontal>
          <Text style={styles.code} selectable>
            {data.text}
            {data.truncated ? "\n… (truncated)" : ""}
          </Text>
        </HorizontalScroll>
      ) : null}
    </View>
  );
}
