import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { type ActivitySite, trackActivity } from "../services/activityLogger";
import {
  PortfolioChatApiError,
  type PortfolioChatHistoryMessage,
  sendPortfolioChatMessage,
} from "../services/portfolioChatApi";

interface ChatMessage extends PortfolioChatHistoryMessage {
  id: string;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: "initial-greeting",
  role: "assistant",
  content:
    "Hi! I'm Muja's AI assistant. Ask me about my engineering work, research papers, or projects.",
};

const CONVERSATION_STORAGE_KEY = "portfolio_chat_conversation_id";

interface SharedChatProps {
  site?: ActivitySite;
}

export const SharedChat = ({ site = "portfolio" }: SharedChatProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(CONVERSATION_STORAGE_KEY);
      if (saved) setConversationId(saved);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  useEffect(() => {
    if (isOpen && messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, messages.length]);

  const toggleChat = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        trackActivity({ site, event: "chat_open" });
      }
      return next;
    });
  };

  const submitMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextHistory: PortfolioChatHistoryMessage[] = [...messages, userMsg].map(
      ({ role, content }) => ({ role, content }),
    );

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await sendPortfolioChatMessage({
        message: trimmed,
        conversation_id: conversationId,
        history: nextHistory.slice(-10),
      });
      if (res.conversation_id) {
        setConversationId(res.conversation_id);
        try {
          window.sessionStorage.setItem(CONVERSATION_STORAGE_KEY, res.conversation_id);
        } catch {
          // Ignore storage errors.
        }
      }
      setMessages((prev) => [
        ...prev,
        { id: `assistant-${Date.now()}`, role: "assistant", content: res.response },
      ]);
    } catch (error) {
      const msg =
        error instanceof PortfolioChatApiError
          ? error.message
          : "Unable to reach the assistant right now. Please try again shortly.";
      setMessages((prev) => [
        ...prev,
        { id: `error-${Date.now()}`, role: "assistant", content: msg },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {isOpen && (
        <section
          aria-label="AI Assistant Chat"
          className="mb-3 w-[min(92vw,380px)] h-[480px] rounded-2xl border border-[#E5E3DC] bg-white shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="px-4 py-3 bg-[#141413] text-[#FAF9F6] flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Ask Muja&apos;s AI</p>
              <p className="text-[11px] text-[#FAF9F6]/70">Powered by YARBA</p>
            </div>
            <button
              type="button"
              onClick={toggleChat}
              aria-label="Close chat"
              className="p-1.5 rounded-lg text-[#FAF9F6]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#141413] text-[#FAF9F6]"
                      : "bg-white border border-[#E5E3DC] text-[#141413]"
                  }`}
                >
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            ))}
            {isLoading && <div className="text-xs text-[#5C5C58] italic px-1">Thinking...</div>}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#E5E3DC] flex gap-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Ask about projects or papers..."
              aria-label="Chat message"
              className="flex-1 resize-none rounded-lg border border-[#E5E3DC] px-3 py-2 text-sm text-[#141413] focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1e40af] disabled:opacity-40 transition-colors cursor-pointer"
            >
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={toggleChat}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        className="w-12 h-12 rounded-full bg-[#141413] text-[#FAF9F6] shadow-lg hover:bg-[#1D4ED8] transition-colors flex items-center justify-center cursor-pointer"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="w-5 h-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 0 1-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8Z"
          />
        </svg>
      </button>
    </div>
  );
};
