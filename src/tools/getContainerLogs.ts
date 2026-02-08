import { tool } from "@langchain/core/tools";
import { GetContainerLogsInput } from "../schemas";
import docker from "../docker";

export const getContainerLogsTool = tool(
  async ({ containerId, tail }): Promise<string> => {
    try {
      const container = docker.getContainer(containerId);
      const logBuffer = await container.logs({
        stdout: true,
        stderr: true,
        tail,
        timestamps: true,
      });

      let logs: string;
      if (Buffer.isBuffer(logBuffer)) {
        logs = stripDockerHeaders(logBuffer);
      } else {
        logs = String(logBuffer);
      }

      return JSON.stringify({
        containerId: containerId.substring(0, 12),
        logs,
      });
    } catch (error: any) {
      return JSON.stringify({ error: error.message });
    }
  },
  {
    name: "get_container_logs",
    description:
      "Get recent log lines from a container. Use tail to limit lines (default: 50).",
    schema: GetContainerLogsInput,
  }
);

/**
 * Docker log streams (TTY=false) use a multiplexed format:
 * each frame has an 8-byte header [stream_type(1), 0, 0, 0, size(4)]
 * followed by the payload. This strips those headers.
 */
function stripDockerHeaders(buffer: Buffer): string {
  const lines: string[] = [];
  let offset = 0;

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) break;
    const payloadSize = buffer.readUInt32BE(offset + 4);
    offset += 8;

    if (offset + payloadSize > buffer.length) break;
    const payload = buffer.toString("utf8", offset, offset + payloadSize);
    lines.push(payload);
    offset += payloadSize;
  }

  return lines.length > 0 ? lines.join("") : buffer.toString("utf8");
}
