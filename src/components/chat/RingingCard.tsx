import { Icon } from "./Icon";

interface RingingCardProps {
  animate: boolean;
  onAnswer: (mic: boolean) => void;
  onDecline: () => void;
  onChat: () => void;
}
export function RingingCard({ animate, onAnswer, onDecline, onChat }: RingingCardProps) {
  const voice = Boolean(
    import.meta.env.PUBLIC_CALL_LIVE_URL || import.meta.env.PUBLIC_CALL_API_URL,
  );
  return (
    <section aria-label="Incoming call from muja.agent" className="incoming muja-panel-enter">
      <div className="caller">
        <div className="caller-photo">
          <img src="/persona/studio.webp" width="98" height="98" alt="" />
          {animate && <span aria-hidden="true" className="muja-ring-pulse-1" />}
        </div>
        <h2>Muja Kayadan</h2>
        <p>AI twin · Voice call</p>
      </div>
      <div className="handset">
        <button type="button" aria-label="Decline call" onClick={onDecline}>
          <span className="hang">
            <Icon name="end" />
          </span>
          Decline
        </button>
        <button type="button" aria-label="Text chat" onClick={onChat}>
          <span>
            <Icon name="terminal" />
          </span>
          Text chat
        </button>
        <button
          type="button"
          aria-label={voice ? "Answer call with mic" : "Answer call"}
          aria-describedby="answer-policy"
          onClick={() => onAnswer(voice)}
        >
          <span className="accept">
            <Icon name="video" />
          </span>
          {voice ? "Answer + mic" : "Answer"}
        </button>
      </div>
      {voice && (
        <button type="button" className="listen-only" onClick={() => onAnswer(false)}>
          Listen only
        </button>
      )}
      <p className="call-note" id="answer-policy">
        {import.meta.env.PUBLIC_CALL_LIVE_URL
          ? "AI voice · ElevenLabs processes spoken questions up to 15s and selected replies. Your camera stays off."
          : voice
            ? "Answer + mic keeps your mic on so you can interrupt. Speech clips up to 15s go to ElevenLabs. Your camera stays off."
            : "Your camera stays off. Choose Talk for browser voice input."}
      </p>
    </section>
  );
}
