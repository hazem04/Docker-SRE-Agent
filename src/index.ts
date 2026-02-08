import * as readline from "readline";
import { HumanMessage } from "@langchain/core/messages";
import { app } from "./agent";
import { resetRestartCounter } from "./tools/restartContainer";
import dotenv from "dotenv";

dotenv.config();

async function main(): Promise<void> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log("=== Docker SRE Agent ===");
  console.log('Type your question about Docker containers. Type "exit" to quit.');
  console.log('Type "reset" to clear conversation and restart counter.\n');

  let conversationMessages: any[] = [];

  const askQuestion = (): void => {
    rl.question("You: ", async (userInput: string) => {
      const trimmed = userInput.trim();

      if (trimmed.toLowerCase() === "exit") {
        console.log("Goodbye.");
        rl.close();
        process.exit(0);
      }

      if (trimmed.toLowerCase() === "reset") {
        conversationMessages = [];
        resetRestartCounter();
        console.log("Conversation and restart counter reset.\n");
        askQuestion();
        return;
      }

      if (!trimmed) {
        askQuestion();
        return;
      }

      try {
        conversationMessages.push(new HumanMessage(trimmed));

        const result = await app.invoke({
          messages: conversationMessages,
        });

        conversationMessages = result.messages;

        const lastMessage = result.messages[result.messages.length - 1];
        if (lastMessage._getType() === "ai" && lastMessage.content) {
          console.log(`\nAgent: ${lastMessage.content}\n`);
        }
      } catch (error: any) {
        console.error(`\nError: ${error.message}\n`);
      }

      askQuestion();
    });
  };

  askQuestion();
}

main().catch(console.error);
