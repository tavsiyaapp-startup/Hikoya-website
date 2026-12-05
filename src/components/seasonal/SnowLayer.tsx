"use client";

// Seasonal decoration — a light "falling snow" layer, home page only. Shown
// through winter (December–February, viewer's local time) and gone the rest of
// the year; it comes back on its own each December with no code change.
//
// Built on the same `falling-leaves` canvas engine as the autumn
// FallingLeavesLayer: a full-screen fixed canvas, clicks pass through it
// (pointer-events: none), it is aria-hidden, and it pauses itself for anyone
// whose system asks for reduced motion (respectReducedMotion defaults to true).
//
// The flakes are our own sprites (two six-armed snowflakes + two soft dots)
// drawn in an icy blue rather than pure white: the light theme background is
// near-white (#F5F4F8, cards #FFFFFF), where white snow would be invisible, so
// a soft blue still reads as snow on both the light and the dark theme.
//
// zIndex 5 keeps the snow above the page background and content but BELOW the
// sticky header (z-50), dropdowns, modals and toasts (z-[100]+), so it only
// ever drifts over the browsing content, never the chrome.
//
// count/opacity are kept modest on purpose: this site runs on a small box
// (3 cores / 4 GB) and is mostly read on phones, so the effect stays cheap —
// the sprites are cached canvases, one drawImage per flake per frame.
import { useEffect, useState } from "react";
import { FallingLeaves } from "falling-leaves/react";

// Winter = December, January, February.
function isWinter(d: Date): boolean {
  const m = d.getMonth();
  return m === 11 || m === 0 || m === 1;
}

// A six-armed snowflake drawn into a small offscreen canvas the engine then
// scales per flake. Colour is a soft ice-blue so it shows on the near-white
// light theme as well as on the dark one.
function makeFlake(color: string, lineWidth: number): HTMLCanvasElement {
  const S = 48;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.translate(S / 2, S / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const R = S / 2 - 4;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -R);
    ctx.stroke();
    // two pairs of side branches along each arm
    for (const f of [0.45, 0.72]) {
      const y = -R * f;
      const len = R * 0.26;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(len * 0.7, y - len * 0.7);
      ctx.moveTo(0, y);
      ctx.lineTo(-len * 0.7, y - len * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
  return c;
}

// A soft round flake (a far, out-of-focus snow speck), fading to transparent.
function makeDot(coreColor: string): HTMLCanvasElement {
  const S = 20;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, coreColor);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildSnowflakeSprites(): CanvasImageSource[] {
  return [
    makeFlake("#A9C4E8", 2.4),
    makeFlake("#8FB0DC", 2),
    makeDot("rgba(200,216,242,0.95)"),
    makeDot("rgba(170,194,230,0.95)"),
  ];
}

export function SnowLayer() {
  const [sprites, setSprites] = useState<CanvasImageSource[] | null>(null);

  useEffect(() => {
    if (!isWinter(new Date())) return; // only during winter; nothing otherwise
    // Sprite canvases need the DOM, so they're built here (client, after mount),
    // not during render — SSR draws nothing, which is right for a canvas
    // decoration. One-time mount sync from the browser, hence the scoped rule
    // exception (same pattern as SubscriptionExpiringPopup).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSprites(buildSnowflakeSprites());
  }, []);

  if (!sprites) return null;

  return (
    <FallingLeaves
      fullScreen
      images={sprites}
      count={26}
      opacity={0.8}
      zIndex={5}
      size={[6, 15]}
      speed={[0.4, 1.1]}
      wind={[-0.3, 0.3]}
      sway={[0.3, 0.9]}
      rotationSpeed={[-0.5, 0.5]}
    />
  );
}
