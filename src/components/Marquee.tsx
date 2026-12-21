import { useState } from "react";
import { Scene } from "./Scene";

export function Marquee() {
  const [paused, pause] = useState(false);
  return (
    <header className="marquee" data-paused={paused}>
      <Scene world="arcade" paused={paused} />
      <h1>
        <span className="sr-only">Arcade</span>
        <svg viewBox="-3 -3 229 56" aria-hidden="true">
          <defs>
            <linearGradient id="chrome" x2="0" y2="1">
              <stop stopColor="#fff" />
              <stop offset=".42" stopColor="#73edff" />
              <stop offset=".48" stopColor="#317cfd" />
              <stop offset=".5" stopColor="#481472" />
              <stop offset=".78" stopColor="#ed38bc" />
              <stop offset="1" stopColor="#ffddfc" />
            </linearGradient>
            <path
              id="letters"
              fillRule="evenodd"
              d="M0 42V10H5V5H10V0H25V5H30V10H35V42H25V28H10V42Z M10 19H25V10H10Z
 M38 42V0H67V5H72V24H66V30H72V42H61V32H56V27H48V42Z M48 18H62V9H48Z
 M110 0V10H86V32H110V42H81V37H76V5H81V0Z
 M114 42V10H119V5H124V0H139V5H144V10H149V42H139V28H124V42Z M124 19H139V10H124Z
 M152 0H176V5H182V10H187V32H182V37H176V42H152Z M162 10V32H172V28H177V14H172V10Z
 M191 0H223V10H201V17H219V25H201V32H223V42H191Z"
            />
          </defs>
          <use href="#letters" y="5" stroke="#ff278b" strokeWidth="2" fill="#400849" />
          <use href="#letters" y="2" stroke="#19083a" strokeWidth="3" />
          <use href="#letters" stroke="#fff4ff" strokeWidth=".8" fill="url(#chrome)" />
        </svg>
      </h1>
      <svg className="coupe" viewBox="0 0 160 60" aria-hidden="true">
        <ellipse cx="80" cy="52" rx="78" ry="5" fill="#160531" />
        <path d="M9 36H151V54H128V47H32V54H9Z" fill="#07051c" />
        <path
          d="M4 42V23L29 18L44 3H116L131 18L156 23V42L134 47H26Z"
          fill="#26114e"
          stroke="#ff89da"
          strokeWidth="2"
        />
        <path d="M35 18L46 5H114L125 18Z" fill="#ff558d" />
        <path d="M42 14H118M45 10H115M0 18H160" stroke="#2d1558" strokeWidth="3" />
        <path d="M5 26H155V37H5Z" fill="#100621" />
        <path d="M9 27H58V34H9ZM102 27H151V34H102Z" fill="#ff165d" className="tail" />
        <path d="M12 29H55M105 29H148" stroke="#ffd5c0" strokeWidth="2" />
        <path d="M66 31H94V41H66Z" fill="#ffe6bc" />
        <text
          x="80"
          y="39"
          fontSize="9"
          textAnchor="middle"
          fontFamily="monospace"
          fontWeight="bold"
          fill="#300439"
        >
          MUJA
        </text>
      </svg>
      <button type="button" className="freeze" onClick={() => pause(!paused)}>
        {paused ? "▶ Play" : "Ⅱ Pause"} scenery
      </button>
    </header>
  );
}
