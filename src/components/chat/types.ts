import type { PortfolioChatHistoryMessage } from "../../services/portfolioChatApi";

export type CallState = "idle" | "ringing" | "connected" | "chat";

export interface ChatMessage extends PortfolioChatHistoryMessage {
  id: string;
  isError?: boolean;
}

export const CALL_EVENT_NAME = "muja:call";
export const CONVERSATION_STORAGE_KEY = "portfolio_chat_conversation_id";

export const prompts = [
  ["Experience", "Where have you worked, and what changed because of your work?"],
  ["Research", "What have you published?"],
  ["Beyond work", "What’s your favorite animal?"],
] as const;
export const INITIAL_MESSAGE: ChatMessage = {
  id: "initial-greeting",
  role: "assistant",
  content:
    "I’m Muja’s AI assistant. Ask a question, paste a job description, or pick a command to draft a prompt.",
};

export const tours = { scan: "Scan-to-BIM", career: "YARBA", chess: "LLM Chess" };
export type Tour = keyof typeof tours;
