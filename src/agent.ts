import {
  StateGraph,
  MessagesAnnotation,
  START,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ChatOpenAI } from "@langchain/openai";
import { AIMessage, SystemMessage, BaseMessage } from "@langchain/core/messages";
import dotenv from "dotenv";
import { SYSTEM_PROMPT } from "./prompts";
import { listContainersTool } from "./tools/listContainers";
import { inspectContainerTool } from "./tools/inspectContainer";
import { getContainerLogsTool } from "./tools/getContainerLogs";
import { restartContainerTool } from "./tools/restartContainer";

dotenv.config();

// ── All tools ───────────────────────────────────────────────
const tools = [
  listContainersTool,
  inspectContainerTool,
  getContainerLogsTool,
  restartContainerTool,
];

// ── LLM with tools bound ───────────────────────────────────
const llm = new ChatOpenAI({
  model: process.env.MODEL_NAME || "qwen2.5-7b-instruct",
  temperature: 0,
  maxTokens: 1024,
  configuration: {
    baseURL: process.env.OPENAI_BASE_URL || "http://localhost:8080/v1",
  },
  apiKey: process.env.OPENAI_API_KEY || "not-needed",
}).bindTools(tools);

// ── Node: call the LLM ─────────────────────────────────────
async function agentNode(
  state: typeof MessagesAnnotation.State
): Promise<{ messages: BaseMessage[] }> {
  const messages = state.messages;
  const hasSystemPrompt =
    messages.length > 0 && messages[0]._getType() === "system";

  const fullMessages = hasSystemPrompt
    ? messages
    : [new SystemMessage(SYSTEM_PROMPT), ...messages];

  const response = await llm.invoke(fullMessages);
  return { messages: [response] };
}

// ── Routing: tool call or end ───────────────────────────────
function shouldContinue(
  state: typeof MessagesAnnotation.State
): "tools" | "__end__" {
  const lastMessage = state.messages[state.messages.length - 1];

  if (
    lastMessage._getType() === "ai" &&
    Array.isArray((lastMessage as AIMessage).tool_calls) &&
    (lastMessage as AIMessage).tool_calls!.length > 0
  ) {
    return "tools";
  }
  return "__end__";
}

// ── Build the graph ─────────────────────────────────────────
const toolNode = new ToolNode(tools);

const workflow = new StateGraph(MessagesAnnotation)
  .addNode("agent", agentNode)
  .addNode("tools", toolNode)
  .addEdge(START, "agent")
  .addConditionalEdges("agent", shouldContinue, ["tools", "__end__"])
  .addEdge("tools", "agent");

export const app = workflow.compile();
