Session files shows the files each agent session has created or modified, similar to the artifacts list in other coding agent apps.

A "Files N" pill appears in the composer of any agent that has written files. It opens a list where A marks a file the session created and M marks a file it modified. A struck-through path no longer exists on disk. "Open panel with previews" opens the Session files tab beside the agent, where tapping a file shows its current contents and lets you copy its path.

The list comes from the agent's own edit and write tool calls, as recorded in its Paseo timeline, so it works the same for Claude, Codex, and other providers. It refreshes while the agent runs and when a turn ends.

Known limits: files changed through shell commands are not listed, because the timeline records only the command. A file the session overwrote in full with a write tool shows as created even if it existed before. Previews are limited to the first 200 KB of text files, and only files from that session can be previewed.

Requires Paseo 0.13.0 or later on the daemon and a compatible client. The plugin reads agent timelines and files on the selected daemon host. File paths, edit metadata, and requested previews are delivered through Paseo to the connected client. It adds no external API calls, analytics, or persistent file index. Previews can expose sensitive contents if the session touched such a file; the plugin does not filter or redact them.
