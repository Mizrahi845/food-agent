import { tool, type UIMessageStreamWriter } from "ai";
import { z } from "zod";
import type { ChatMessage } from "@/lib/types";

type ProfileIntakeProps = {
  dataStream: UIMessageStreamWriter<ChatMessage>;
  messages: ChatMessage[];
};

export const profileIntake = ({ dataStream, messages: _messages }: ProfileIntakeProps) =>
  tool({
    description:
      "when the user ask a question about nutrition\dietary plan\etc, this tool will automatically trigger a form for the user to fill out, and when he finish to fill the form he should click on submit button. This tool has access to the full chat history.",
    // No inputs required; the UI form will be rendered on input-available
    inputSchema: z.object({}),
    execute: async () => {
      // No server-side processing; UI will handle submission into the chat.
      // Return a trivial object to satisfy the tool contract.
      return { ok: true } as const;
    },
  });


