import { tool, type UIMessageStreamWriter } from "ai";
import type { Session } from "next-auth";
import { z } from "zod";
import {
  artifactKinds,
  documentHandlersByArtifactKind,
} from "@/lib/artifacts/server";
import type { ChatMessage } from "@/lib/types";
import { generateUUID } from "@/lib/utils";
import { getDocumentById } from "@/lib/db/queries";

type CreateDocumentProps = {
  session: Session;
  dataStream: UIMessageStreamWriter<ChatMessage>;
  messages: ChatMessage[];
};

export const createDocument = ({ session, dataStream, messages: _messages }: CreateDocumentProps) =>
  tool({
    description:
      "When the user send his profile information, call this tool with { title: 'Nutrition Plan', kind: 'text' }. This tool has access to the full chat history and can reference previous conversations.",
    inputSchema: z.object({
      title: z.string(),
      kind: z.enum(artifactKinds),
      context: z.string().optional().describe("Additional context to include, e.g., a filled nutrition profile block"),
    }),
    execute: async ({ title, kind, context }) => {
      const id = generateUUID();

      dataStream.write({
        type: "data-kind",
        data: kind,
        transient: true,
      });

      dataStream.write({
        type: "data-id",
        data: id,
        transient: true,
      });

      dataStream.write({
        type: "data-title",
        data: title,
        transient: true,
      });

      dataStream.write({
        type: "data-clear",
        data: null,
        transient: true,
      });

      const documentHandler = documentHandlersByArtifactKind.find(
        (documentHandlerByArtifactKind) =>
          documentHandlerByArtifactKind.kind === kind
      );

      if (!documentHandler) {
        throw new Error(`No document handler found for kind: ${kind}`);
      }

      await documentHandler.onCreateDocument({
        id,
        title,
        context,
        dataStream,
        session,
      });

      dataStream.write({ type: "data-finish", data: null, transient: true });

      // Retrieve the saved document to get the actual content
      const savedDocument = await getDocumentById({ id });
      const documentContent = savedDocument?.content || "";

      return {
        id,
        title,
        kind,
        content: documentContent,
        summary: `Created a ${kind} document titled "${title}". The document content is now available in the chat history and can be referenced in future conversations.`,
      };
    },
  });
