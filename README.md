# Docker SRE Agent

An autonomous AI agent that monitors, diagnoses, and triages Docker container issues — built with **LangGraph**, **TypeScript**, and a **local LLM** via llama.cpp.

The agent follows a structured SRE workflow: list containers, inspect unhealthy ones, read logs, diagnose root cause, and take corrective action (with safety guardrails).

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-Agent_Framework-blue)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-Schema_Validation-purple)

## Architecture

```
User Query ("check my containers")
        │
        ▼
┌──────────────────────────┐
│     LangGraph Agent      │
│                          │
│  ┌────────┐              │
│  │  LLM   │─── decides ──┼──► which tool to call
│  └────────┘              │
│       │                  │
│  ┌────────┐              │
│  │ Tools  │─── executes ─┼──► Docker Engine API
│  └────────┘              │
│       │                  │
│  ┌────────────┐          │
│  │ Conditional│─── loop ─┼──► back to LLM or return answer
│  └────────────┘          │
└──────────────────────────┘
        │
        ▼
  Structured Incident Report
```

The agent uses a **ReAct-style loop**: the LLM reasons about the current state, selects a tool, observes the result, and repeats until it has enough information to respond.

## Tech Stack

| Layer              | Technology                                         |
| ------------------ | -------------------------------------------------- |
| Agent Framework    | LangGraph (`StateGraph` + `ToolNode`)              |
| LLM               | Local llama.cpp server (OpenAI-compatible API)     |
| LLM Binding        | `@langchain/openai` (`ChatOpenAI` with custom baseURL) |
| Tool Validation    | Zod schemas on all tool inputs and outputs         |
| Infrastructure API | Dockerode (Docker Engine API client)               |
| Language           | TypeScript                                         |

## Project Structure

```
docker-sre-agent/
├── src/
│   ├── index.ts              # Terminal chat loop (readline)
│   ├── agent.ts              # LangGraph StateGraph definition
│   ├── prompts.ts            # System prompt (SRE persona)
│   ├── docker.ts             # Dockerode client singleton
│   ├── schemas.ts            # Zod schemas for all tool I/O
│   └── tools/
│       ├── listContainers.ts # List running/stopped containers
│       ├── inspectContainer.ts # Get container state, exit code, restarts
│       ├── getContainerLogs.ts # Read container logs (with Docker stream header parsing)
│       └── restartContainer.ts # Restart with safety limits (max 1 per session)
├── test-apps/
│   ├── crashing-app/         # Simulates a crash-looping Node.js app
│   └── overloaded-app/       # Simulates a memory-leaking app (OOM kill)
├── docker-compose.yml        # 3 test containers for demo scenarios
├── package.json
├── tsconfig.json
└── .env
```

## Tools

The agent has 4 tools that interact with the Docker Engine API:

| Tool                 | Action                      | Safety                                    |
| -------------------- | --------------------------- | ----------------------------------------- |
| `list_containers`    | List all containers         | Read-only                                 |
| `inspect_container`  | Get container details       | Read-only                                 |
| `get_container_logs` | Read recent log lines       | Read-only                                 |
| `restart_container`  | Restart a container         | Requires `reason`, max 1 restart/session  |

All tool inputs are validated with **Zod schemas**. The `restart_container` tool enforces a hard limit of 1 restart per session and requires the agent to provide an explicit reason before acting.

## Safety Guardrails

- **Restart limit**: Max 1 container restart per session (enforced at tool level)
- **Mandatory reasoning**: The restart tool requires a `reason` field — the LLM must explain why before acting
- **Escalation**: If the agent is unsure, it asks the user instead of acting
- **Structured workflow**: The system prompt enforces a step-by-step diagnosis before any corrective action
- **Output validation**: All Docker API responses are parsed through Zod schemas before reaching the LLM

## Prerequisites

- **Node.js** >= 18
- **Docker Desktop** running
- **llama.cpp** server with a tool-calling capable model (4B-7B recommended)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Create a `.env` file:

```env
OPENAI_BASE_URL=http://localhost:8080/v1
MODEL_NAME=your_model
DOCKER_SOCKET_PATH=//./pipe/docker_engine
MAX_RESTARTS_PER_RUN=1
```

> On Linux/macOS, change `DOCKER_SOCKET_PATH` to `/var/run/docker.sock`

### 3. Start the llama.cpp server

```bash
llama-server --jinja -fa -hf model --port 8080
```

Models tested:

| Model                   | Size | Notes                              |
| ----------------------- | ---- | ---------------------------------- |
| Qwen2.5-7B-Instruct    | 7B   | Best overall for structured tool use |
| Qwen3-4B               | 4B   | Smallest viable option              |
| Gemma-3-4B-IT           | 4B   | Good function calling support       |

### 4. Start test containers

```bash
docker compose up -d --build
```

This spins up 3 containers:

| Container        | Behavior                              | What the agent should find         |
| ---------------- | ------------------------------------- | ---------------------------------- |
| `healthy-app`    | nginx serving traffic normally        | Running, healthy, no issues        |
| `crashing-app`   | Crashes every 10s, restarts up to 5x  | Crash loop, non-zero exit code     |
| `overloaded-app` | Leaks memory until OOM-killed (64MB)  | Exit code 137, memory warnings     |

### 5. Run the agent

```bash
npm run dev
```

## Usage

```
=== Docker SRE Agent ===
Type your question about Docker containers. Type "exit" to quit.
Type "reset" to clear conversation and restart counter.

You: What containers are running?

Agent: **Step 1: Listing containers**
Let me check what containers are currently running.
[calls list_containers]

I found 3 containers:
- healthy-app (running) — nginx:alpine
- crashing-app (restarting) — crash loop detected
- overloaded-app (exited) — stopped unexpectedly
...
```

### Example prompts

| Prompt                                        | Expected behavior                              |
| --------------------------------------------- | ---------------------------------------------- |
| `What containers are running?`                | Lists all 3 containers with status             |
| `Diagnose crashing-app`                       | Inspects, reads logs, finds crash loop          |
| `Check overloaded-app`                        | Finds OOM (exit 137) and memory warnings        |
| `Restart all containers`                      | Restarts 1, refuses the rest (safety limit)     |

## How It Works

### Agent Loop (LangGraph StateGraph)

```
START → [agent] → conditional check
                    ├── tool_calls present → [tools] → back to [agent]
                    └── no tool_calls      → END
```

1. **Agent node**: Calls the LLM with conversation history + system prompt
2. **Conditional edge**: If the LLM returned tool calls, route to the tools node; otherwise end
3. **Tools node**: Executes the selected tool(s) via `ToolNode`, returns results
4. **Loop**: Results go back to the agent node for the next reasoning step

### Prompt Engineering for Small Models

The system prompt is optimized for 4B-7B parameter models:

- ~250 tokens total (preserves context window)
- Numbered step-by-step workflow (prevents skipping steps)
- Explicit tool names matching definitions (reduces hallucinated tool names)
- Capitalized emphasis for constraints (`IN ORDER`, `NEVER`)
- Structured output format (`**Step N: [action]**`)

### Docker Log Stream Parsing

The `getContainerLogs` tool includes a `stripDockerHeaders()` function that handles Docker's multiplexed log stream protocol. When TTY is disabled (default), Docker prepends an 8-byte binary header to each log frame — this function strips those headers to produce clean text for the LLM.

## Development

```bash
# Build TypeScript
npm run build

# Run in development (tsx, no compile step)
npm run dev

# Run compiled version
npm start
```

## License

MIT
