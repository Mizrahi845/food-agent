import { tool, type UIMessageStreamWriter } from "ai";
import type { Session } from "next-auth";
import { z } from "zod";
import { documentHandlersByArtifactKind } from "@/lib/artifacts/server";
import { getDocumentById } from "@/lib/db/queries";
import type { ChatMessage } from "@/lib/types";

type UpdateDocumentProps = {
  session: Session;
  dataStream: UIMessageStreamWriter<ChatMessage>;
  messages: ChatMessage[];
};

export const updateDocument = ({ session, dataStream, messages: _messages }: UpdateDocumentProps) =>
  tool({
    description: "Update a document with the given description. This tool has access to the full chat history and can reference previous conversations and documents.",
    inputSchema: z.object({
      id: z.string().describe("The ID of the document to update"),
      description: z
        .string()
        .describe("The description of changes that need to be made"),
    }),
    execute: async ({ id, description }) => {
      const document = await getDocumentById({ id });

      if (!document) {
        return {
          error: "Document not found",
        };
      }

      dataStream.write({
        type: "data-clear",
        data: null,
        transient: true,
      });

      const documentHandler = documentHandlersByArtifactKind.find(
        (documentHandlerByArtifactKind) =>
          documentHandlerByArtifactKind.kind === document.kind
      );

      if (!documentHandler) {
        throw new Error(`No document handler found for kind: ${document.kind}`);
      }

      await documentHandler.onUpdateDocument({
        document,
        description,
        dataStream,
        session,
      });

      dataStream.write({ type: "data-finish", data: null, transient: true });

      // Retrieve the updated document to get the new content
      const updatedDocument = await getDocumentById({ id });
      const documentContent = updatedDocument?.content || "";

      return {
        id,
        title: document.title,
        kind: document.kind,
        content: documentContent,
        summary: `Updated the ${document.kind} document titled "${document.title}". Changes made: ${description}. The updated content is now available in the chat history.`,
      };
    },
  });
