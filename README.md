# Aurora Ops

An agentic AI platform that automates first-line IT operations.

Three specialist LLM agents inspect a machine, an orchestrator routes a plain-English
request to the right one, and a chain diagnoses, decides, acts, and then **verifies its own
work**. A routine diagnose-and-remediate sweep that takes around 30 minutes by hand
finishes in under 10 seconds.

**▶ [Watch the demo](https://youtu.be/0EZnk7h80Dw)** — 2 minutes, shows the console, the
orchestrator, and the remediation chain running live.

Built during an AI Analyst internship at EY.

```
backend/    FastAPI + LangGraph + LangChain, on Groq   → localhost:8000
frontend/   Next.js 16 console                          → localhost:3000
```

---

## Quick start

You need **Python 3.11+**, **Node 20+**, and a free Groq API key from
[console.groq.com](https://console.groq.com).

**Terminal 1 — backend**

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # macOS/Linux: cp .env.example .env
# put your GROQ_API_KEY in .env, then:
uvicorn api:app --reload --port 8000
```

**Terminal 2 — frontend**

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000, create a workspace, and go to `/run`.

The database is a SQLite file created on first run — nothing to install or migrate.

---

## What it does

| Agent | Tools | Can it change anything? |
|---|---|---|
| **System Health** | 18 — CPU, memory, disk, swap, network, processes, services, ports | No. Read-only |
| **Log Analyzer** | 7 — read, tail, count levels, search patterns, time ranges | No. Read-only |
| **Backup & DR** | 8 — create, verify integrity, restore, clean up, check DR status | **Yes** — the only agent that acts |

Two LangGraph state machines sit on top:

- **`orchestrator.py`** — an LLM router reads your request and picks one of the three.
- **`auto_ops.py`** — diagnose → decide → act → **verify**. The verify node runs no tools;
  it reviews what happened and states whether the issue is actually resolved.

## Reaching machines

`backend/transport.py` is the seam that makes this about a fleet rather than one laptop.
Three implementations; the only difference is who opens the connection.

| Type | Who connects | Install needed | Notes |
|---|---|---|---|
| `local` | Nobody — same machine | No | psutil, in-process |
| `ssh` | **We** connect out to them | No | Needs a route in and a credential |
| `agent` | **They** connect out to us | One small daemon | Crosses NAT and outbound-only firewalls |

The agent enrols once with a short-lived, single-use token, receives a long-lived key, then
polls for work every 3 seconds. Nothing inbound is ever opened, which is what makes it
installable on a managed corporate endpoint.

## External dependencies

**One external service.** Everything else is local.

| Dependency | Type | Notes |
|---|---|---|
| **Groq API** | External | The only one. Runs `llama-3.3-70b-versatile`. Swappable for a local model in one line. |
| **SQLite** | Local file | Not a database server. No credentials, no connection string. |

No cloud database, no other API keys, no telemetry. CPU, memory, disk and log readings come
from the operating system itself.

## Security posture

- Passwords hashed with scrypt at double the OWASP floor; only the hash is stored.
- Session tokens, enrolment tokens and agent keys stored as SHA-256 digests — the server
  never holds the value it checks against.
- SSH credentials encrypted at rest with Fernet; plaintext exists only in memory.
- LLM-generated code runs through an AST validator that denies by default, in a restricted
  namespace with a 10-second timeout.
- Log reads are path-guarded — no absolute paths, no `..`, and filenames containing `env`,
  `secret`, `password`, `token` or `key` are refused.

**Known gaps — not production-hardened:**

- If `ITOPS_SECRET_KEY` is unset, credential encryption falls back to a fixed development
  key. The health endpoint reports which is in use, but nothing refuses to start.
- The SSH transport uses `AutoAddPolicy`, trusting an unknown host key on first contact.
- SQLite, single process. Fine for one operator; not a multi-tenant control plane.
- The diagnostic command menu is Windows-only.

## A note on media

The console's decorative background videos (~150 MB) are not committed here — the app runs
without them, those sections simply fall back to flat colour. They live in the original
split repos, [`aurora-ops-hub`](https://github.com/Mr-Bathwal/aurora-ops-hub) and
[`aurora-ops-frontend`](https://github.com/Mr-Bathwal/aurora-ops-frontend), which are kept
intact as the full-media archive.
