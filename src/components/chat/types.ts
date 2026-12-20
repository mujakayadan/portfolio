import type { PortfolioChatHistoryMessage } from "../../services/portfolioChatApi";

export type CallState = "idle" | "ringing" | "connected" | "chat";

export interface ChatMessage extends PortfolioChatHistoryMessage {
  id: string;
  isError?: boolean;
}

export const CALL_EVENT_NAME = "muja:call";
export const CONVERSATION_STORAGE_KEY = "portfolio_chat_conversation_id";

export const COUNCIL_STAGES = [
  { id: "router", label: "router" },
  { id: "profile", label: "profile retriever" },
  { id: "papers", label: "papers retriever" },
  { id: "composer", label: "composer" },
] as const;

export const INITIAL_MESSAGE: ChatMessage = {
  id: "initial-greeting",
  role: "assistant",
  content:
    "Connection established. Ask about projects, research papers, systems architecture, or engineering work.",
};

export const tours = { scan: "Scan-to-BIM", career: "YARBA", chess: "LLM Chess" };
export type Tour = keyof typeof tours;
