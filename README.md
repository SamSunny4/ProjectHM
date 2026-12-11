# ProjectHM

Antigravity, OpenCode and this local ChatGPT/Codex workspace share this Git working tree. A local Model Context Protocol (MCP) server gives each app a mailbox for questions, task handoffs and replies. Git tracks the project files and relay configuration. SQLite stores messages under `.projecthm/`, which Git ignores.

## Try a handoff

1. Open this folder in each app. In this chat, say “Ask OpenCode to review README.md and reply with anything unclear.”
2. In OpenCode, say “Check my ProjectHM inbox and handle the review request.”
3. Back here, say “Check my ProjectHM inbox for OpenCode's reply.”

Use Antigravity in either role the same way. Each app checks during an active turn. Messages wait between turns or while an app is closed. Only the text an agent sends through the relay is shared. To bring another agent up to speed, include the relevant decisions and paths in the message.

## Connections on this machine

| App | Identity | Configuration |
| --- | --- | --- |
| ChatGPT desktop / Codex | `codex` | `.codex/config.toml` in this trusted project |
| OpenCode 2.x | `opencode` | `opencode.json` in this project |
| Antigravity | `antigravity` | `.agents/mcp_config.json` plus a user-level `projecthm` registration for the installed IDE |

The Antigravity user entry is visible across its projects and points to this folder. Use it for ProjectHM work. If an existing session still has its old tool list, the terminal commands in [AGENTS.md](AGENTS.md) work immediately. The three MCP launch commands use absolute paths to `E:/ProjectHM` so they work regardless of the app's starting directory.

## Rebuild and verify

From the project root on Windows, use Python 3.11+ and uv to restore the locked dependencies and exercise all six message routes with a temporary mailbox.

```powershell
uv sync --project orchestration --locked
.\orchestration\.venv\Scripts\python.exe orchestration/check.py
```

After a move or clone, update the root path in the three configuration files and the Antigravity user entry before running the check. The terminal mailbox commands need only Python's standard library.

Client configuration references are available in the [Codex MCP guide](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), [OpenCode MCP guide](https://opencode.ai/docs/mcp-servers) and [Antigravity MCP guide](https://antigravity.google/docs/mcp/?tab=ide).
