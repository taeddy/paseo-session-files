import type { PluginButtonContentProps } from "@getpaseo/plugin/client";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { FileList } from "./file-list";
import { useSessionFiles } from "./panel";

const POPOVER_LIMIT = 20;

export function createFilesPopover(openPanel: (workspaceId: string, agentId: string) => void) {
  return function FilesPopover(props: PluginButtonContentProps) {
    const { theme, close } = props;
    const agentId = props.context === "agent" ? props.agentId : "";
    const files = useSessionFiles(agentId);
    const styles = useMemo(
      () => ({
        root: { width: 360, maxWidth: "100%" as const, maxHeight: 420, padding: 8, gap: 6 },
        muted: { color: theme.colors.foregroundMuted, fontSize: 13, padding: 8 },
        footer: { padding: 8, borderTopWidth: 1, borderTopColor: theme.colors.border },
        link: { color: theme.colors.accent, fontSize: 13 },
      }),
      [theme],
    );
    const showPanel = () => {
      close();
      openPanel(props.workspaceId, agentId);
    };
    const list = files.data?.files ?? [];
    return (
      <View style={styles.root}>
        {files.isPending ? <Text style={styles.muted}>Loading…</Text> : null}
        {files.isSuccess && list.length === 0 ? (
          <Text style={styles.muted}>No created or modified files yet.</Text>
        ) : null}
        <ScrollView>
          <FileList theme={theme} files={list.slice(0, POPOVER_LIMIT)} onPressFile={showPanel} />
        </ScrollView>
        {list.length > POPOVER_LIMIT ? (
          <Text style={styles.muted}>+{list.length - POPOVER_LIMIT} more</Text>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Open session files panel" onPress={showPanel} style={styles.footer}>
          <Text style={styles.link}>Open panel with previews</Text>
        </Pressable>
      </View>
    );
  };
}
