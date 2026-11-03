"use client";
import { useId } from "react";

/** Two-sparkle brand mark (blue→indigo gradient) with a soft pulsing glow. */
export default function Sparkle({ size = 20, className = "" }: { size?: number; className?: string }) {
  const g = "spark-" + useId().replace(/:/g, "");
  return (
    <span className={`sparkle-mark ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e3edff" />
            <stop offset="0.5" stopColor="#7cb0ff" />
            <stop offset="1" stopColor="#8b7cff" />
          </linearGradient>
        </defs>
        <g fill={`url(#${g})`} stroke="rgba(255,255,255,.55)" strokeWidth=".6" strokeLinejoin="round">
          <path transform="translate(0.5 0.5) scale(0.62)" d="M12 0 C12 6.6 6.6 12 0 12 C6.6 12 12 17.4 12 24 C12 17.4 17.4 12 24 12 C17.4 12 12 6.6 12 0 Z" />
          <path transform="translate(11 10.5) scale(0.42)" d="M12 0 C12 6.6 6.6 12 0 12 C6.6 12 12 17.4 12 24 C12 17.4 17.4 12 24 12 C17.4 12 12 6.6 12 0 Z" />
        </g>
      </svg>
    </span>
  );
}
