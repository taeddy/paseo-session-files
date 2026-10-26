import type { PluginTheme } from "@getpaseo/plugin";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import type { SessionFile } from "../shared/files";

interface FileListProps {
  theme: PluginTheme;
  files: readonly SessionFile[];
  selectedPath?: string | null;
  onPressFile(file: SessionFile): void;
}

export function FileList({ theme, files, selectedPath, onPressFile }: FileListProps) {
  const styles = useMemo(
    () => ({
      row: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 6,
      },
      selected: { backgroundColor: theme.colors.surface2 },
      badge: { width: 14, fontWeight: "700" as const, textAlign: "center" as const },
      path: { flex: 1, color: theme.colors.foreground, fontSize: 13 },
      missing: { color: theme.colors.foregroundMuted, textDecorationLine: "line-through" as const },
      meta: { color: theme.colors.foregroundMuted, fontSize: 12 },
    }),
    [theme],
  );
  return (
    <View>
      {files.map((file) => {
        const created = file.change === "created";
        return (
          <Pressable
            key={file.path}
            accessibilityRole="button"
            accessibilityLabel={`${created ? "Created" : "Modified"} ${file.displayPath}`}
            onPress={() => onPressFile(file)}
            style={[styles.row, file.path === selectedPath ? styles.selected : null]}
          >
            <Text
              style={[
                styles.badge,
                { color: created ? theme.colors.statusSuccess : theme.colors.statusWarning },
              ]}
            >
              {created ? "A" : "M"}
            </Text>
            <Text style={[styles.path, file.exists ? null : styles.missing]} numberOfLines={1}>
              {file.displayPath}
            </Text>
            {file.edits > 1 ? <Text style={styles.meta}>×{file.edits}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
