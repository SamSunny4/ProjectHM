"""Exercise each configured MCP launch command against a temporary mailbox."""

import asyncio
import json
import tempfile
import tomllib
from contextlib import AsyncExitStack
from itertools import permutations
from pathlib import Path

from mcp import ClientSession, StdioServerParameters, stdio_client


ROOT = Path(__file__).resolve().parents[1]


def commands():
    codex = tomllib.loads((ROOT / ".codex/config.toml").read_text("utf8"))
    antigravity = json.loads((ROOT / ".agents/mcp_config.json").read_text("utf8"))
    opencode = json.loads((ROOT / "opencode.json").read_text("utf8"))
    result = {"opencode": opencode["mcp"]["servers"]["projecthm"]["command"]}
    for role, config in [
        ("codex", codex["mcp_servers"]["projecthm"]),
        ("antigravity", antigravity["mcpServers"]["projecthm"]),
    ]:
        result[role] = [config["command"], *config["args"]]
    return result


async def call(client, name, **arguments):
    result = await client.call_tool(name, arguments)
    if result.isError:
        raise RuntimeError(f"{name}: {result.content}")
    return result.structuredContent


async def check(state_dir):
    clients = {}
    async with AsyncExitStack() as stack:
        for role, command in commands().items():
            params = StdioServerParameters(
                command=command[0], args=command[1:],
                env={"PROJECTHM_STATE_DIR": state_dir},
            )
            streams = await stack.enter_async_context(stdio_client(params))
            client = await stack.enter_async_context(ClientSession(*streams))
            await client.initialize()
            tools = await client.list_tools()
            assert {"send_message", "read_inbox", "finish_message"} <= {
                tool.name for tool in tools.tools
            }
            clients[role] = client

        for sender, recipient in permutations(clients, 2):
            body = f"Test handoff from {sender} to {recipient}"
            sent = await call(clients[sender], "send_message", recipient=recipient, body=body)
            incoming = (await call(clients[recipient], "read_inbox"))["result"]
            assert len(incoming) == 1 and incoming[0]["id"] == sent["id"]
            assert incoming[0]["sender"] == sender and incoming[0]["body"] == body
            args = {"message_id": sent["id"], "reply": "Received"}
            finished = await call(clients[recipient], "finish_message", **args)
            assert await call(clients[recipient], "finish_message", **args) == finished
            replies = (await call(clients[sender], "read_inbox"))["result"]
            assert len(replies) == 1 and replies[0]["reply_to"] == sent["id"]
            assert replies[0]["body"] == "Received" and replies[0]["sender"] == recipient
            await call(clients[sender], "finish_message", message_id=replies[0]["id"])
            print(f"{sender} -> {recipient} -> {sender}: OK")

        for client in clients.values():
            assert not (await call(client, "read_inbox"))["result"]


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as state_dir:
        asyncio.run(check(state_dir))
