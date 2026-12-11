"""Shared local mailboxes for the agents working in ProjectHM."""

import argparse
import json
import os
import sqlite3
from contextlib import closing, contextmanager
from pathlib import Path
from typing import Literal, get_args


Agent = Literal["antigravity", "opencode", "codex"]
AGENTS = get_args(Agent)
PROJECT = Path(__file__).resolve().parents[1]


@contextmanager
def database():
    folder = Path(os.environ.get("PROJECTHM_STATE_DIR", PROJECT / ".projecthm"))
    folder.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(folder / "mailbox.sqlite3", timeout=10)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY,
                sender TEXT NOT NULL,
                recipient TEXT NOT NULL,
                body TEXT NOT NULL,
                reply_to INTEGER UNIQUE REFERENCES messages(id),
                sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                finished_at TEXT
            )
        """)
        with db:
            yield db


def checked_body(text):
    text = text.strip()
    if not 1 <= len(text) <= 12000:
        raise ValueError("Message text must contain 1 to 12000 characters.")
    return text


def send(sender, recipient, body):
    if recipient not in AGENTS or recipient == sender:
        raise ValueError("Choose another ProjectHM agent as the recipient.")
    with database() as db:
        row = db.execute(
            "INSERT INTO messages(sender, recipient, body) VALUES (?, ?, ?)",
            (sender, recipient, checked_body(body)),
        )
        return {"id": row.lastrowid, "recipient": recipient}


def inbox(agent, after=0):
    with database() as db:
        rows = db.execute("""
            SELECT id, sender, body, reply_to, sent_at FROM messages
            WHERE recipient = ? AND finished_at IS NULL AND id > ?
            ORDER BY id LIMIT 20
        """, (agent, after))
        return [dict(row) for row in rows]


def finish(agent, message_id, reply=None):
    if reply is not None:
        reply = checked_body(reply)
    with database() as db:
        # Serialize the state check, reply insertion and acknowledgement across clients.
        db.execute("BEGIN IMMEDIATE")
        message = db.execute(
            "SELECT sender, finished_at FROM messages WHERE id = ? AND recipient = ?",
            (message_id, agent),
        ).fetchone()
        if message is None:
            raise ValueError("This message does not exist in your mailbox.")
        reply_id = None
        if message["finished_at"] is not None:
            previous = db.execute(
                "SELECT id, body FROM messages WHERE reply_to = ?", (message_id,)
            ).fetchone()
            if reply is not None and (previous is None or previous["body"] != reply):
                raise ValueError("Already finished. Send a new message for a follow-up.")
            if previous:
                reply_id = previous["id"]
        else:
            if reply is not None:
                reply_id = db.execute("""
                    INSERT INTO messages(sender, recipient, body, reply_to)
                    VALUES (?, ?, ?, ?)
                """, (agent, message["sender"], reply, message_id)).lastrowid
            db.execute(
                "UPDATE messages SET finished_at = CURRENT_TIMESTAMP WHERE id = ?",
                (message_id,),
            )
        return {"finished": message_id, "reply_id": reply_id}


def serve(agent):
    from mcp.server.fastmcp import FastMCP

    server = FastMCP("projecthm", log_level="WARNING", instructions=(
        f"You are connected to the ProjectHM mailbox as {agent}. "
        "Check read_inbox for handoffs. Use finish_message with a reply to return a result."
    ))

    @server.tool()
    def send_message(recipient: Agent, body: str) -> dict[str, str | int]:
        """Deliver a question, work request or update to another ProjectHM agent."""
        return send(agent, recipient, body)

    @server.tool()
    def read_inbox(after: int = 0) -> list[dict[str, str | int | None]]:
        """Read up to 20 pending messages. Pass the last ID as after for the next page."""
        return inbox(agent, after)

    @server.tool()
    def finish_message(message_id: int, reply: str | None = None) -> dict[str, int | None]:
        """Acknowledge a message and optionally send one linked reply to its sender."""
        return finish(agent, message_id, reply)

    server.run(transport="stdio")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("agent", choices=AGENTS)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("serve", help="Run as an MCP server over stdio")
    read = commands.add_parser("inbox", help="Read pending messages")
    read.add_argument("--after", type=int, default=0)
    post = commands.add_parser("send", help="Send a message")
    post.add_argument("recipient", choices=AGENTS)
    post.add_argument("body")
    done = commands.add_parser("finish", help="Acknowledge and optionally reply")
    done.add_argument("message_id", type=int)
    done.add_argument("--reply")
    args = parser.parse_args()
    if args.action == "serve":
        serve(args.agent)
        return
    try:
        if args.action == "inbox":
            result = inbox(args.agent, args.after)
        elif args.action == "send":
            result = send(args.agent, args.recipient, args.body)
        else:
            result = finish(args.agent, args.message_id, args.reply)
    except (ValueError, sqlite3.Error) as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
