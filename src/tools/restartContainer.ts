import { tool } from "@langchain/core/tools";
import { RestartContainerInput } from "../schemas";
import docker from "../docker";

let restartCount = 0;
const MAX_RESTARTS = parseInt(process.env.MAX_RESTARTS_PER_RUN || "1", 10);

export function resetRestartCounter(): void {
  restartCount = 0;
}

export const restartContainerTool = tool(
  async ({ containerId, reason }): Promise<string> => {
    try {
      if (restartCount >= MAX_RESTARTS) {
        return JSON.stringify({
          containerId,
          success: false,
          message: `Restart limit reached (${MAX_RESTARTS} per session). Cannot restart. Reason was: ${reason}`,
        });
      }

      const container = docker.getContainer(containerId);
      const info = await container.inspect();
      const containerName = info.Name.replace(/^\//, "");

      await container.restart({ t: 10 });
      restartCount++;

      return JSON.stringify({
        containerId: containerId.substring(0, 12),
        success: true,
        message: `Container '${containerName}' restarted successfully. Reason: ${reason}. Restarts remaining: ${MAX_RESTARTS - restartCount}.`,
      });
    } catch (error: any) {
      return JSON.stringify({
        containerId,
        success: false,
        message: `Failed to restart: ${error.message}`,
      });
    }
  },
  {
    name: "restart_container",
    description:
      "Restart a Docker container. REQUIRES a reason explaining why. Limited to 1 restart per session.",
    schema: RestartContainerInput,
  }
);
