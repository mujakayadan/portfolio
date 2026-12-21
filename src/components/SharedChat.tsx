import { useCallback, useEffect, useRef, useState } from "react";
import { type ActivitySite, trackActivity } from "../services/activityLogger";
import {
  PortfolioChatApiError,
  type PortfolioChatHistoryMessage,
  sendPortfolioChatMessage,
} from "../services/portfolioChatApi";
import { ChatPanel } from "./chat/ChatPanel";
import { ConnectedCallView } from "./chat/ConnectedCallView";
import { CALL_KEYFRAMES_CSS } from "./chat/callStyles";
import { RingingCard } from "./chat/RingingCard";
import { RobotCallLauncher } from "./chat/RobotCallLauncher";
import {
  CALL_EVENT_NAME,
  type CallState,
  type ChatMessage,
  CONVERSATION_STORAGE_KEY,
  INITIAL_MESSAGE,
  type Tour,
  tours,
} from "./chat/types";
import { useMotionPause } from "./chat/useMotionPause";

interface SharedChatProps {
  site?: ActivitySite;
}

export const SharedChat = ({ site = "portfolio" }: SharedChatProps) => {
  const container = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const dock = { left, onDock: () => setLeft(!left) };
  const [handsFree, setHandsFree] = useState(false);
  const [invitation, setInvitation] = useState(0);
  const [intro, setIntro] = useState<Tour | "hello">("hello");
  const [callState, setCallState] = useState<CallState>("idle");
  const open = callState !== "idle";
  useEffect(() => {
    const viewport = window.visualViewport,
      el = container.current;
    if (!open || !viewport || !el) return;
    // Mobile keyboards can shrink the visual viewport without resizing the layout.
    const sync = () => {
      const offset =
        viewport.scale === 1 ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop) : 0;
      el.style.setProperty("--keyboard", `${String(offset)}px`);
      el.style.setProperty(
        "--visible-height",
        `${String(viewport.scale === 1 ? viewport.height : innerHeight)}px`,
      );
      el.toggleAttribute("data-short", viewport.height < 490);
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
      el.style.removeProperty("--keyboard");
      el.style.removeProperty("--visible-height");
      el.removeAttribute("data-short");
    };
  }, [open]);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const { animate } = useMotionPause();

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(CONVERSATION_STORAGE_KEY);
      if (saved) setConversationId(saved);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  const triggerIncomingCall = useCallback(() => {
    setCallState((prev) => (prev === "idle" ? "ringing" : prev));
  }, []);

  useEffect(() => {
    const handleCallEvent = (event: Event) => {
      const question = (event as CustomEvent).detail?.question;
      if (typeof question === "string") {
        setIntro("hello");
        setInput(question);
        setCallState("chat");
        trackActivity({ site, event: "chat_open" });
        return;
      }
      const topic = (event as CustomEvent).detail?.topic;
      if (typeof topic === "string" && Object.hasOwn(tours, topic)) {
        setHandsFree(false);
        setInvitation((id) => id + 1);
        setIntro(topic as Tour);
        setCallState("connected");
      } else triggerIncomingCall();
    };
    window.addEventListener(CALL_EVENT_NAME, handleCallEvent);
    return () => {
      window.removeEventListener(CALL_EVENT_NAME, handleCallEvent);
    };
  }, [triggerIncomingCall, site]);

  useEffect(() => {
    if (callState !== "ringing" && callState !== "chat") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setCallState("idle");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [callState]);

  const handleAnswer = (mic: boolean) => {
    setHandsFree(mic);
    trackActivity({ site, event: "chat_open" });
    setIntro("hello");
    setCallState("connected");
  };

  const handleDecline = () => {
    setCallState("idle");
  };

  const handleContinueToChat = () => {
    setCallState("chat");
  };

  const handleReplayGreeting = () => {
    setHandsFree(false);
    setIntro("hello");
    setCallState("connected");
  };

  const handleHangUp = useCallback(() => {
    setCallState("idle");
  }, []);

  const submitMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    const nextHistory: PortfolioChatHistoryMessage[] = messages
      .filter((item) => !item.isError && item.id !== INITIAL_MESSAGE.id)
      .map(({ role, content }) => ({ role, content }));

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
        { id: `error-${Date.now()}`, role: "assistant", content: msg, isError: true },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div ref={container} className="assistant-dock" data-left={left}>
      <style>{CALL_KEYFRAMES_CSS}</style>

      {callState === "ringing" && (
        <RingingCard
          onChat={() => {
            trackActivity({ site, event: "chat_open" });
            handleContinueToChat();
          }}
          animate={animate}
          onAnswer={handleAnswer}
          onDecline={handleDecline}
        />
      )}

      {callState === "connected" && (
        <ConnectedCallView
          {...dock}
          key={invitation}
          intro={intro}
          handsFree={handsFree}
          onTurn={(question, answer) =>
            setMessages((prev) => [
              ...prev,
              { id: `question-${Date.now()}`, role: "user", content: question },
              { id: `reply-${Date.now()}`, role: "assistant", content: answer },
            ])
          }
          animate={animate}
          onContinueToChat={(draft) => {
            if (draft) setInput(draft);
            handleContinueToChat();
          }}
          onHangUp={handleHangUp}
        />
      )}

      {callState === "chat" && (
        <ChatPanel
          {...dock}
          site={site}
          animate={animate}
          messages={messages}
          input={input}
          isLoading={isLoading}
          onInputChange={setInput}
          onSubmit={() => {
            void submitMessage();
          }}
          onReplayGreeting={handleReplayGreeting}
          onHangUp={handleHangUp}
        />
      )}

      {callState === "idle" && (
        <RobotCallLauncher site={site} animate={animate} onClick={triggerIncomingCall} />
      )}
    </div>
  );
};
