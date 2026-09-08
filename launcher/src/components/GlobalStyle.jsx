import React from "react";
export default function GlobalStyle() {
  return (
    <style>{`
      @keyframes neonFlicker { 0%,100% { opacity:1; } 92% { opacity:1; } 93% { opacity:0.4; } 94% { opacity:1; } }
      @keyframes pulseDot { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
      @keyframes pulseRing { 0% { transform:scale(1); opacity:0.6; } 100% { transform:scale(1.6); opacity:0; } }
      @media (prefers-reduced-motion: reduce) { .motion { animation: none !important; } }
    `}</style>
  );
}