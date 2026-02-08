import { tool } from "@langchain/core/tools";
import { ListContainersInput, ListContainersOutput } from "../schemas";
import docker from "../docker";

export const listContainersTool = tool(
  async ({ all }): Promise<string> => {
    try {
      const containers = await docker.listContainers({ all });

      const parsed = containers.map((c) => ({
        id: c.Id.substring(0, 12),
        name: (c.Names[0] || "").replace(/^\//, ""),
        image: c.Image,
        state: c.State,
        status: c.Status,
      }));

      const validated = ListContainersOutput.parse(parsed);
      return JSON.stringify(validated, null, 2);
    } catch (error: any) {
      return JSON.stringify({ error: error.message });
    }
  },
  {
    name: "list_containers",
    description:
      "List Docker containers. Returns id, name, image, state, status for each.",
    schema: ListContainersInput,
  }
);
