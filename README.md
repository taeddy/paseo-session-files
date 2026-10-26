# Paseo session files

A Paseo plugin that lists files created or modified by an agent session and previews their current contents.

A **Files N** button appears in the agent composer when its timeline contains edit or write calls. Open it for a short list, or select **Open panel with previews** to view the full list and preview a file. Paths can be copied from the preview panel.

## Install on a host

Requires Paseo **0.13.0 or later** on the daemon and a compatible client. Plugins are installed separately on each daemon host.

Enable plugins under **Settings → Plugins** on the target host, then enter this source in **Plugin source** and select **Install plugin**:

```text
https://github.com/taeddy/paseo-session-files.git
```

Or run this command on the target daemon machine:

```sh
paseo plugin install https://github.com/taeddy/paseo-session-files.git
paseo plugin ls
```

Check that `paseo-session-files` reports `running`. Paseo compiles the TypeScript source; no separate build or dependency installation is needed for this plugin at runtime.

To update a Git installation, run on that host:

```sh
paseo plugin update paseo-session-files
```

## Data access

The plugin reads the selected host's agent timelines to identify edit and write tool calls. It checks whether those paths exist and reads a file on request for a preview. File paths, edit metadata, and requested previews are sent through Paseo to the connected client. The plugin adds no external API calls, analytics, or persistent file index. Its collection cache is held in daemon memory.

Previews show current disk contents, which may contain private information or credentials if the session touched such a file. There is no sensitive-file filter or automatic redaction. Install and use the plugin only with trusted hosts and clients. Paseo plugins run as trusted, unsandboxed code.

## Limits

- Files changed only through shell commands are not listed.
- A full-file write is labeled created even when it overwrites an existing file.
- Text previews read at most 200 KiB; files containing NUL bytes are treated as binary.
- The collector reads at most 100 pages of 200 timeline entries in each collection pass, so long histories may be incomplete.
- The panel shows current file contents, rather than a historical snapshot or diff.

## Development

```sh
npm ci --ignore-scripts
npm run typecheck
paseo plugin install /absolute/path/to/paseo-session-files
```

After source changes, run `npm run typecheck` and `paseo plugin reload paseo-session-files` on the development host.
