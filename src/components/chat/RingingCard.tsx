import { Icon } from "./Icon";

interface RingingCardProps {
  animate: boolean;
  onAnswer: () => void;
  onDecline: () => void;
  onChat: () => void;
}
export function RingingCard({ animate, onAnswer, onDecline, onChat }: RingingCardProps) {
  return (
    <section aria-label="Incoming call from muja.agent" className="incoming muja-panel-enter">
      <div className="caller">
        <div className="caller-photo">
          <img src="/persona/studio.webp" width="98" height="98" alt="" />
          {animate && <span aria-hidden="true" className="muja-ring-pulse-1" />}
        </div>
        <h2>Muja Kayadan</h2>
        <p>AI twin · Video call</p>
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
        <button type="button" aria-label="Answer call" onClick={onAnswer}>
          <span className="accept">
            <Icon name="video" />
          </span>
          Answer
        </button>
      </div>
      <p className="call-note">Your camera stays off. The mic starts only when you choose Talk.</p>
    </section>
  );
}
