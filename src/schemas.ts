import { z } from "zod";

// ── listContainers ──────────────────────────────────────────
export const ListContainersInput = z.object({
  all: z.boolean().default(false).describe("Include stopped containers"),
});

export const ContainerSummary = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string(),
  state: z.string(),
  status: z.string(),
});

export const ListContainersOutput = z.array(ContainerSummary);

// ── inspectContainer ────────────────────────────────────────
export const InspectContainerInput = z.object({
  containerId: z.string().describe("Container ID or name"),
});

export const InspectContainerOutput = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string(),
  state: z.object({
    status: z.string(),
    running: z.boolean(),
    exitCode: z.number(),
    startedAt: z.string(),
    finishedAt: z.string(),
  }),
  restartCount: z.number(),
  platform: z.string(),
  ports: z.array(z.string()),
});

// ── getContainerLogs ────────────────────────────────────────
export const GetContainerLogsInput = z.object({
  containerId: z.string().describe("Container ID or name"),
  tail: z.number().default(50).describe("Number of lines from the end"),
});

export const GetContainerLogsOutput = z.object({
  containerId: z.string(),
  logs: z.string(),
});

// ── restartContainer ────────────────────────────────────────
export const RestartContainerInput = z.object({
  containerId: z.string().describe("Container ID or name"),
  reason: z.string().describe("Why this restart is needed"),
});

export const RestartContainerOutput = z.object({
  containerId: z.string(),
  success: z.boolean(),
  message: z.string(),
});
