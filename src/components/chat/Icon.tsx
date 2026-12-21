const paths = {
  micOff:
    "M3 3l18 18M9 5a3 3 0 0 1 6 1v5M9 9v3a3 3 0 0 0 5 2M5 11v1a7 7 0 0 0 12 5M19 11v1l-.2 1M12 19v3",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3",
  speaker: "M3 9h4l5-4v14l-5-4H3z M16 9a4 4 0 0 1 0 6 M19 6a8 8 0 0 1 0 12",
  muted: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14M16 5v14",
  end: "M2 14c0-6 20-6 20 0v2a1 1 0 0 1-1 1l-4-1-1-1v-2a15 15 0 0 0-8 0v2l-1 1-4 1a1 1 0 0 1-1-1z",
  video:
    "M3 6h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M15 10l6-4v12l-6-4",
  keyboard:
    "M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15h6",
  terminal: "M4 6l6 6-6 6m9 0h7",
  send: "M12 20V4M5 11l7-7 7 7",
  min: "M6 9l6 6 6-6",
  max: "M4 10V4h6M14 20h6v-6M4 4l6 6m4 4 6 6",
  close: "M6 6l12 12M6 18 18 6",
  dock: "M3 8h18l-4-4M21 16H3l4 4",
  stop: "M6 6h12v12H6z",
  copy: "M9 9h11v12H9zM15 6V3H4v12h2",
  check: "M4 12l5 5L20 6",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={name === "end" || name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
