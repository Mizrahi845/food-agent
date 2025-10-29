"use client";
import type { UseChatHelpers } from "@ai-sdk/react";
import equal from "fast-deep-equal";
import { motion } from "framer-motion";
import { memo, useEffect, useState } from "react";
import type { Vote } from "@/lib/db/schema";
import type { ChatMessage } from "@/lib/types";
import { cn, sanitizeText } from "@/lib/utils";
import { useDataStream } from "./data-stream-provider";
import { DocumentToolResult } from "./document";
import { DocumentPreview } from "./document-preview";
import { MessageContent } from "./elements/message";
import { Response } from "./elements/response";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "./elements/tool";
import ChefGptLogo from "@/public/images/image.png";
import { MessageActions } from "./message-actions";
import { MessageEditor } from "./message-editor";
import { MessageReasoning } from "./message-reasoning";
import { PreviewAttachment } from "./preview-attachment";
import { Weather } from "./weather";
import { NutritionProfileIntake } from "./nutrition-profile-intake";
import { useIsMobile } from "@/hooks/use-mobile";

interface RecipeResult {
  success: boolean;
  message: string;
  recipes: Array<{
    id: string;
    name: string;
    prepTime: number;
    cookTime: number;
    totalTime: number;
    servings: number;
    rating: number;
    cuisine: string;
    url: string;
    nutrition: Record<string, any>;
    timing: Record<string, any>;
    content: string;
    relevanceScore: number;
  }>;
  searchQuery?: string;
  filters?: {
    cuisine?: string;
    maxPrepTime?: number;
    maxCookTime?: number;
    minRating?: number;
  };
  error?: string;
}

const RecipeResults = ({ result }: { result: RecipeResult }) => {
  if (!result.success) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50">
        {result.message}
        {result.error && (
          <div className="mt-2 text-sm">שגיאה: {result.error}</div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-6">
        {result.recipes.map((recipe) => {
          const formatCuisine = (path: string) => {
            const parts = (path || "").split("/").filter(Boolean);
            return parts.length ? parts.join(" > ") : path;
          };

          const displayPrep =
            (recipe.timing?.["Prep Time"] as string | undefined) ??
            (recipe.prepTime > 0 ? `${recipe.prepTime} דק'` : "—");
          const displayCook =
            (recipe.timing?.["Cook Time"] as string | undefined) ??
            (recipe.cookTime > 0 ? `${recipe.cookTime} דק'` : "—");
          const displayTotal =
            (recipe.timing?.["Total Time"] as string | undefined) ??
            (recipe.totalTime > 0 ? `${recipe.totalTime} דק'` : "—");

          const renderNutritionValue = (value: unknown) => {
            if (value && typeof value === "object") {
              const v = (value as Record<string, unknown>).value as
                | string
                | number
                | undefined;
              const pct = (value as Record<string, unknown>).percentage as
                | string
                | number
                | undefined;
              const pctText = pct ? `${pct}%` : undefined;
              return [v, pctText].filter(Boolean).join(" ");
            }
            return String(value ?? "");
          };

          return (
            <div
              key={recipe.id}
              className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800"
            >
              <div className="mb-4">
                <h4 className="text-xl font-bold text-gray-900 dark:text-white">
                  {recipe.name}
                </h4>
                <div className="mt-2 flex flex-wrap gap-4 text-sm text-gray-600 dark:text-gray-300">
                  <span className="flex items-center gap-1">
                    <span className="font-medium">דירוג:</span>
                    <span className="text-yellow-500">
                      {"★".repeat(Math.floor(recipe.rating))}
                    </span>
                    <span>({recipe.rating}/5)</span>
                  </span>
                  <span>
                    <span className="font-medium">מטבח:</span>{" "}
                    {formatCuisine(recipe.cuisine)}
                  </span>
                  <span>
                    <span className="font-medium">מנות:</span> {recipe.servings}
                  </span>
                </div>
              </div>

              <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-950/50">
                  <div className="text-sm font-medium text-blue-700 dark:text-blue-300">
                    זמן הכנה
                  </div>
                  <div className="text-lg font-bold text-blue-900 dark:text-blue-100">
                    {displayPrep}
                  </div>
                </div>
                <div className="rounded-lg bg-orange-50 p-3 dark:bg-orange-950/50">
                  <div className="text-sm font-medium text-orange-700 dark:text-orange-300">
                    זמן בישול
                  </div>
                  <div className="text-lg font-bold text-orange-900 dark:text-orange-100">
                    {displayCook}
                  </div>
                </div>
                <div className="rounded-lg bg-green-50 p-3 dark:bg-green-950/50">
                  <div className="text-sm font-medium text-green-700 dark:text-green-300">
                    זמן כולל
                  </div>
                  <div className="text-lg font-bold text-green-900 dark:text-green-100">
                    {displayTotal}
                  </div>
                </div>
              </div>

              {recipe.nutrition && Object.keys(recipe.nutrition).length > 0 && (
                <div className="mb-4">
                  <h5 className="mb-2 font-semibold text-gray-900 dark:text-white">
                    מידע תזונתי
                  </h5>
                  <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {Object.entries(recipe.nutrition).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="font-medium capitalize">{key}:</span>
                          <span>{renderNutritionValue(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {recipe.timing && Object.keys(recipe.timing).length > 0 && (
                <div className="mb-4">
                  <h5 className="mb-2 font-semibold text-gray-900 dark:text-white">
                    פרטי זמנים
                  </h5>
                  <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-700">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      {Object.entries(recipe.timing).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="font-medium capitalize">{key}:</span>
                          <span>{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {recipe.url && (
                <div className="mb-2">
                  <a
                    href={recipe.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    צפייה במתכון המלא
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                      />
                    </svg>
                  </a>
                </div>
              )}

              <div className="text-xs text-gray-500 dark:text-gray-400">
                ציון רלוונטיות: {(recipe.relevanceScore * 100).toFixed(1)}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PurePreviewMessage = ({
  chatId,
  message,
  vote,
  isLoading,
  setMessages,
  regenerate,
  isReadonly,
  requiresScrollPadding,
  sendMessage,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
  sendMessage?: UseChatHelpers<ChatMessage>["sendMessage"];
}) => {
  const [mode, setMode] = useState<"view" | "edit">("view");
  const isMobile = useIsMobile();

  type MinimalPart = {
    type: string;
    text?: string;
    toolCallId?: string;
    input?: unknown;
    output?: unknown;
    state?:
      | "input-available"
      | "input-streaming"
      | "output-available"
      | "output-error";
    filename?: string;
    mediaType?: string;
    url?: string;
  };

  type AttachmentPart = {
    type: "file";
    filename?: string;
    mediaType: string;
    url: string;
  };

  const attachmentsFromMessage = (
    message.parts as unknown as MinimalPart[]
  ).filter((part): part is AttachmentPart => part.type === "file");

  useDataStream();

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={message.role}
      data-testid={`message-${message.role}`}
      initial={{ opacity: 0 }}
    >
      <div
        className={cn("flex w-full items-start gap-2 md:gap-3", {
          "justify-end": message.role === "user" && mode !== "edit",
          "justify-start": message.role === "assistant",
        })}
      >
        {message.role === "assistant" && !isMobile && (
          <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-white ">
            <img
              src={ChefGptLogo.src}
              alt="ChefGPT Logo"
              className="w-full h-full"
            />
          </div>
        )}

        <div
          className={cn("flex flex-col", {
            "gap-2 md:gap-4": (message.parts as unknown as MinimalPart[])?.some(
              (p: MinimalPart) => p.type === "text" && (p.text ?? "").trim()
            ),
            "min-h-96": message.role === "assistant" && requiresScrollPadding,
            "w-full":
              (message.role === "assistant" &&
                (message.parts as unknown as MinimalPart[])?.some(
                  (p: MinimalPart) => p.type === "text" && (p.text ?? "").trim()
                )) ||
              mode === "edit",
            "max-w-[calc(100%-2.5rem)] sm:max-w-[min(fit-content,80%)]":
              message.role === "user" && mode !== "edit",
          })}
        >
          {attachmentsFromMessage.length > 0 && (
            <div
              className="flex flex-row justify-end gap-2"
              data-testid={"message-attachments"}
            >
              {attachmentsFromMessage.map((attachment: AttachmentPart) => (
                <PreviewAttachment
                  attachment={{
                    name: (attachment.filename ?? "file") as string,
                    contentType: attachment.mediaType,
                    url: attachment.url as string,
                  }}
                  key={(attachment.url as string) ?? "attachment"}
                />
              ))}
            </div>
          )}

          {(message.parts as unknown as MinimalPart[])?.map(
            (part: MinimalPart, index: number) => {
              const { type } = part;
              const key = `message-${message.id}-part-${index}`;

              if (type === "reasoning" && (part.text ?? "").trim().length > 0) {
                return (
                  <MessageReasoning
                    isLoading={isLoading}
                    key={key}
                    reasoning={part.text ?? ""}
                  />
                );
              }

              if (type === "text") {
                if (mode === "view") {
                  return (
                    <div key={key}>
                      <MessageContent
                        className={cn({
                          "w-fit break-words rounded-2xl px-3 py-2 text-white":
                            message.role === "user",
                          "bg-transparent px-0 py-0":
                            message.role === "assistant",
                        })}
                        data-testid="message-content"
                        style={
                          message.role === "user"
                            ? { backgroundColor: "#F17E32" }
                            : undefined
                        }
                      >
                        <Response>{sanitizeText(part.text ?? "")}</Response>
                      </MessageContent>
                    </div>
                  );
                }

                if (mode === "edit") {
                  return (
                    <div
                      className="flex w-full flex-row items-start gap-3"
                      key={key}
                    >
                      <div className="size-8" />
                      <div className="min-w-0 flex-1">
                        <MessageEditor
                          key={message.id}
                          message={message}
                          regenerate={regenerate}
                          setMessages={setMessages}
                          setMode={setMode}
                        />
                      </div>
                    </div>
                  );
                }
              }

              if (type === "tool-createDocument") {
                const { toolCallId } = part;

                if (
                  typeof part.output === "object" &&
                  part.output !== null &&
                  "error" in (part.output as Record<string, unknown>)
                ) {
                  return (
                    <div
                      className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                      key={toolCallId}
                    >
                      Error creating document:{" "}
                      {String(
                        (
                          part.output as Record<string, unknown> & {
                            error?: unknown;
                          }
                        ).error
                      )}
                    </div>
                  );
                }

                return (
                  <DocumentPreview
                    isReadonly={isReadonly}
                    key={toolCallId ?? `create-doc-${index}`}
                    result={part.output as any}
                  />
                );
              }

              if (type === "tool-updateDocument") {
                const { toolCallId } = part;

                if (
                  typeof part.output === "object" &&
                  part.output !== null &&
                  "error" in (part.output as Record<string, unknown>)
                ) {
                  return (
                    <div
                      className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                      key={toolCallId}
                    >
                      Error updating document:{" "}
                      {String(
                        (
                          part.output as Record<string, unknown> & {
                            error?: unknown;
                          }
                        ).error
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    className="relative"
                    key={toolCallId ?? `update-doc-${index}`}
                  >
                    <DocumentPreview
                      args={
                        {
                          ...(typeof part.output === "object" && part.output
                            ? (part.output as Record<string, unknown>)
                            : {}),
                          isUpdate: true,
                        } as any
                      }
                      isReadonly={isReadonly}
                      result={part.output as any}
                    />
                  </div>
                );
              }

              if (type === "tool-requestSuggestions") {
                const { toolCallId, state } = part;

                return (
                  <Tool defaultOpen={true} key={toolCallId}>
                    <ToolHeader
                      state={(state ?? "input-available") as any}
                      type="tool-requestSuggestions"
                    />
                    <ToolContent>
                      {state === "input-available" && (
                        <ToolInput input={part.input} />
                      )}
                      {state === "output-available" && (
                        <ToolOutput
                          errorText={undefined}
                          output={
                            typeof part.output === "object" &&
                            part.output !== null &&
                            "error" in
                              (part.output as Record<string, unknown>) ? (
                              <div className="rounded border p-2 text-red-500">
                                Error:{" "}
                                {String(
                                  (
                                    part.output as Record<string, unknown> & {
                                      error?: unknown;
                                    }
                                  ).error
                                )}
                              </div>
                            ) : (
                              <DocumentToolResult
                                isReadonly={isReadonly}
                                result={part.output as any}
                                type="request-suggestions"
                              />
                            )
                          }
                        />
                      )}
                    </ToolContent>
                  </Tool>
                );
              }

              if (type === "tool-profileIntake") {
                const { toolCallId, state } = part;

                return (
                  <Tool defaultOpen={true} key={toolCallId}>
                    <ToolHeader
                      state={(state ?? "input-available") as any}
                      type="tool-profileIntake"
                    />
                    <ToolContent>
                      <div className="p-3">
                        <NutritionProfileIntake
                          isSubmitting={isLoading}
                          sendMessage={sendMessage as any}
                        />
                      </div>
                    </ToolContent>
                  </Tool>
                );
              }

              if (type === "tool-retrieveRecipes") {
                const { toolCallId, state } = part;

                return (
                  <Tool defaultOpen={true} key={toolCallId}>
                    <ToolHeader
                      state={(state ?? "input-available") as any}
                      type="tool-retrieveRecipes"
                    />
                    <ToolContent>
                      {state === "output-available" && (
                        <ToolOutput
                          errorText={undefined}
                          output={
                            typeof part.output === "object" &&
                            part.output !== null &&
                            "error" in
                              (part.output as Record<string, unknown>) ? (
                              <div className="rounded border p-2 text-red-500">
                                Error:{" "}
                                {String(
                                  (
                                    part.output as Record<string, unknown> & {
                                      error?: unknown;
                                    }
                                  ).error
                                )}
                              </div>
                            ) : (
                              <RecipeResults result={part.output as any} />
                            )
                          }
                        />
                      )}
                    </ToolContent>
                  </Tool>
                );
              }

              return null;
            }
          )}

          {!isReadonly && (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              setMode={setMode}
              vote={vote}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
};

export const PreviewMessage = memo(
  PurePreviewMessage,
  (prevProps, nextProps) => {
    if (prevProps.isLoading !== nextProps.isLoading) {
      return false;
    }
    if (prevProps.message.id !== nextProps.message.id) {
      return false;
    }
    if (prevProps.requiresScrollPadding !== nextProps.requiresScrollPadding) {
      return false;
    }
    if (!equal(prevProps.message.parts, nextProps.message.parts)) {
      return false;
    }
    if (!equal(prevProps.vote, nextProps.vote)) {
      return false;
    }

    return false;
  }
);

export const ThinkingMessage = () => {
  const role = "assistant";

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={role}
      data-testid="message-assistant-loading"
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      initial={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start justify-start gap-3">
        <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-white ">
          <img
            src={ChefGptLogo.src}
            alt="ChefGPT Logo"
            className="w-full h-full"
          />
        </div>

        <div className="flex w-full flex-col gap-2 md:gap-4">
          <div className="p-0 text-muted-foreground text-base">חושב...</div>
        </div>
      </div>
    </motion.div>
  );
};
