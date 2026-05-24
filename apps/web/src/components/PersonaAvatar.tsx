"use client";

import type { PersonaId } from "@debate/shared-types";

export const PERSONA_COLORS: Record<PersonaId, string> = {
  professor: "#6B7FD7",
  street_fighter: "#E94B3C",
  empath: "#E0A458",
};

interface PersonaAvatarProps {
  personaId: PersonaId;
  speaking: boolean;
  size?: number;
  className?: string;
}

const IDLE_MOUTHS: Record<PersonaId, string> = {
  professor: "M 35 58 Q 50 58 65 58",
  street_fighter: "M 30 60 Q 50 64 70 60",
  empath: "M 36 56 Q 50 64 64 56",
};

export function PersonaAvatar({
  personaId,
  speaking,
  size = 80,
  className = "",
}: PersonaAvatarProps) {
  const color = PERSONA_COLORS[personaId];
  const idleMouth = IDLE_MOUTHS[personaId];
  const mouthClass = speaking ? "mouth-speaking" : "";

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      aria-hidden
    >
      {personaId === "professor" && (
        <g>
          <circle
            cx="50"
            cy="45"
            r="28"
            fill="#1a1a2e"
            stroke={color}
            strokeWidth="2"
          />
          <rect
            x="28"
            y="42"
            width="18"
            height="10"
            rx="5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <rect
            x="52"
            y="42"
            width="18"
            height="10"
            rx="5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <line
            x1="46"
            y1="47"
            x2="54"
            y2="47"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="37" cy="47" r="2" fill={color} />
          <circle cx="63" cy="47" r="2" fill={color} />
        </g>
      )}

      {personaId === "street_fighter" && (
        <g>
          <rect
            x="22"
            y="17"
            width="56"
            height="56"
            rx="8"
            fill="#1a0f0f"
            stroke={color}
            strokeWidth="2"
          />
          <line
            x1="28"
            y1="33"
            x2="44"
            y2="40"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1="56"
            y1="40"
            x2="72"
            y2="33"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect x="30" y="44" width="14" height="3" rx="1" fill={color} />
          <rect x="56" y="44" width="14" height="3" rx="1" fill={color} />
        </g>
      )}

      {personaId === "empath" && (
        <g>
          <ellipse
            cx="50"
            cy="45"
            rx="26"
            ry="30"
            fill="#1a1510"
            stroke={color}
            strokeWidth="2"
          />
          <path
            d="M 30 36 Q 38 32 45 38"
            stroke={color}
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 55 38 Q 62 32 70 36"
            stroke={color}
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="37" cy="46" r="3" fill={color} />
          <circle cx="63" cy="46" r="3" fill={color} />
          <circle cx="38" cy="45" r="1" fill="#ffffff" />
          <circle cx="64" cy="45" r="1" fill="#ffffff" />
        </g>
      )}

      <path
        d={idleMouth}
        className={mouthClass}
        stroke={color}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}
