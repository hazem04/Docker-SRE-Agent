import { tool } from "@langchain/core/tools";
import { InspectContainerInput } from "../schemas";
import docker from "../docker";

export const inspectContainerTool = tool(
  async ({ containerId }): Promise<string> => {
    try {
      const container = docker.getContainer(containerId);
      const info = await container.inspect();

      const result = {
        id: info.Id.substring(0, 12),
        name: info.Name.replace(/^\//, ""),
        image: info.Config.Image,
        state: {
          status: info.State.Status,
          running: info.State.Running,
          exitCode: info.State.ExitCode,
          startedAt: info.State.StartedAt,
          finishedAt: info.State.FinishedAt,
        },
        restartCount: info.RestartCount,
        platform: info.Platform || "unknown",
        ports: Object.keys(info.Config.ExposedPorts || {}).map(String),
      };

      return JSON.stringify(result, null, 2);
    } catch (error: any) {
      return JSON.stringify({ error: error.message });
    }
  },
  {
    name: "inspect_container",
    description:
      "Get detailed info about a container: state, exit code, restart count, ports.",
    schema: InspectContainerInput,
  }
);
