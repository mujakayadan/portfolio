export const CALL_KEYFRAMES_CSS = `
@keyframes muja-call-ring-expand {
  0% {
    transform: scale(0.92);
    opacity: 0.72;
  }
  70% {
    transform: scale(1.42);
    opacity: 0;
  }
  100% {
    transform: scale(1.42);
    opacity: 0;
  }
}

@keyframes muja-call-handset-jiggle {
  0%, 100% {
    transform: rotate(0deg);
  }
  15% {
    transform: rotate(-10deg);
  }
  30% {
    transform: rotate(9deg);
  }
  45% {
    transform: rotate(-7deg);
  }
  60% {
    transform: rotate(5deg);
  }
  75% {
    transform: rotate(0deg);
  }
}

@keyframes muja-call-wave-bar {
  0%, 100% {
    transform: scaleY(0.28);
  }
  50% {
    transform: scaleY(1);
  }
}

@keyframes muja-call-dot-travel {
  0% {
    transform: translateX(0%);
    opacity: 0.25;
  }
  20% {
    opacity: 1;
  }
  80% {
    opacity: 1;
  }
  100% {
    transform: translateX(100%);
    opacity: 0.25;
  }
}

@keyframes muja-call-halo-pulse {
  0%, 100% {
    transform: scale(1);
    opacity: 0.55;
  }
  50% {
    transform: scale(1.06);
    opacity: 0.95;
  }
}

@keyframes muja-call-led-blink {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

@keyframes muja-call-slide-up {
  0% {
    transform: translateY(10px) scale(0.98);
    opacity: 0;
  }
  100% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}

.muja-ring-pulse-1 {
  animation: muja-call-ring-expand 2.2s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
}

.muja-ring-pulse-2 {
  animation: muja-call-ring-expand 2.2s cubic-bezier(0.2, 0.7, 0.3, 1) 0.75s infinite;
}

.muja-handset-jiggle {
  transform-origin: 41px 35px;
  animation: muja-call-handset-jiggle 1.8s ease-in-out infinite;
}

.muja-wave-bar {
  transform-origin: center;
  animation: muja-call-wave-bar 0.95s ease-in-out infinite;
}

.muja-council-dot {
  animation: muja-call-dot-travel 1.15s linear infinite;
}

.muja-halo-pulse {
  animation: muja-call-halo-pulse 2.4s ease-in-out infinite;
}

.muja-led-blink {
  animation: muja-call-led-blink 1.4s ease-in-out infinite;
}

.muja-panel-enter {
  animation: muja-call-slide-up 0.22s ease-out both;
}

@media (prefers-reduced-motion: reduce) {
  .muja-ring-pulse-1,
  .muja-ring-pulse-2,
  .muja-handset-jiggle,
  .muja-wave-bar,
  .muja-council-dot,
  .muja-halo-pulse,
  .muja-led-blink,
  .muja-panel-enter {
    animation: none;
  }
}
`;
