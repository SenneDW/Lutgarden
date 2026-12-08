import type { ReactNode } from "react";

/** The line icons of the HUD buttons, drawn alike: 24 × 24, round strokes in the text colour. */

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** A house: back to the home screen. */
export function HomeIcon() {
  return (
    <Icon>
      <path d="M3 11 12 3.5 21 11" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </Icon>
  );
}

/** A speaker with sound waves: turn the sound on. */
export function SpeakerIcon() {
  return (
    <Icon>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
      <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
    </Icon>
  );
}

/** An open book: the rules. */
export function BookIcon() {
  return (
    <Icon>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
      <path d="M12 6.5v13" />
    </Icon>
  );
}

/** Two fanned cards with an arrow under them: sort your hand. */
export function SortIcon() {
  return (
    <Icon>
      <rect
        x="4"
        y="3.5"
        width="8"
        height="11"
        rx="1.5"
        transform="rotate(-10 8 9)"
      />
      <rect
        x="11"
        y="3.5"
        width="8"
        height="11"
        rx="1.5"
        transform="rotate(10 15 9)"
      />
      <path d="M4.5 19.5h15" />
      <path d="m16.5 17 3 2.5-3 2.5" />
    </Icon>
  );
}

/** A cog: the settings. */
export function GearIcon() {
  return (
    <Icon>
      <g strokeWidth={3}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <line
            key={angle}
            x1="12"
            y1="3"
            x2="12"
            y2="5"
            transform={`rotate(${angle} 12 12)`}
          />
        ))}
      </g>
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2.2" />
    </Icon>
  );
}

/** Three lines: the menu on a phone. */
export function MenuIcon() {
  return (
    <Icon>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </Icon>
  );
}

/** Two bars: ask for a pause. */
export function PauseIcon() {
  return (
    <Icon>
      <path d="M9 5.5v13" />
      <path d="M15 5.5v13" />
    </Icon>
  );
}

/** An open door with an arrow out: leave the table. */
export function DoorIcon() {
  return (
    <Icon>
      <path d="M13.5 20.5H5.5v-17h8" />
      <path d="M10 12h10" />
      <path d="m16.5 8.5 3.5 3.5-3.5 3.5" />
    </Icon>
  );
}
