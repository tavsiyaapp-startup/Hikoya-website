"use client";

// Seasonal decoration — a "rope light" garland that spirals around the floating
// desktop menu pill (TopNav), winter only. The visible front strands cross the
// pill face (under the text), the other half wraps around the back (behind the
// pill's frosted background) and peeks out along the top and bottom edges, the
// way a light rope wound around a handrail looks.
//
// The helix is generated for the pill's current size (it re-runs when the menu
// width changes — language toggle, resize) and split into a FRONT path (toward
// the viewer) and a BACK path. Small bulbs are laid along the whole length and
// cycle through five colours (blue/green/red/yellow/orange) via the `hk-garland`
// keyframes in globals.css; under prefers-reduced-motion they stay as static
// multi-colour dots.
//
// Layering is done by the parent (TopNav): this component renders two absolutely
// positioned layers with z-index 1 (back, behind the pill bg) and 3 (front,
// above the bg but UNDER the text), so letters always stay readable on top.
//
// Settings below are the ones chosen in the design demo.
import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from "react";

const MT = 16; // vertical room above/below the pill for bulbs + glow (px)
const PITCH = 112; // horizontal distance per full turn of the spiral
const ROPE = 4; // wire thickness
const BW = 6; // bulb diameter
const GAP = 11; // spacing between bulbs along the rope
const SPEED = 4.5; // seconds for one full colour cycle

const COLORS = ["#3b82f6", "#22c55e", "#ef4444", "#facc15", "#fb923c"];

type Bulb = { x: number; y: number; delay: number; color: string };
type Geometry = { W: number; H: number; frontD: string; backD: string; front: Bulb[]; back: Bulb[] };

// Stable pseudo-random in [0,1) from an index — gives the "scattered" (vразнобой)
// look without Math.random() in render (keeps the output pure/deterministic).
function jitter(i: number): number {
  return ((i * 9301 + 49297) % 233280) / 233280;
}

function compute(W: number, pillH: number): Geometry {
  const H = pillH + MT * 2;
  const cy = MT + pillH / 2;
  const R = pillH / 2 + 3; // rope sits just outside the surface
  const inset = pillH / 2; // start/stop past the rounded ends
  const xStart = inset;
  const xEnd = W - inset;
  const phase = -Math.PI / 2; // begin a strand at the top edge

  const theta = (x: number) => phase + (2 * Math.PI * (x - xStart)) / PITCH;
  const yAt = (x: number) => cy - R * Math.cos(theta(x));
  const frontAt = (x: number) => Math.sin(theta(x)) >= 0;

  const step = 2.5;
  let frontD = "";
  let backD = "";
  let cur: boolean | null = null;
  let prev: [number, number] | null = null;
  const samples: Array<[number, number, boolean]> = [];

  for (let x = xStart; x <= xEnd + 0.1; x += step) {
    const y = yAt(x);
    const f = frontAt(x);
    samples.push([x, y, f]);
    if (cur === null || f !== cur) {
      const s = prev ?? [x, y];
      const seg = ` M ${s[0].toFixed(1)} ${s[1].toFixed(1)} L ${x.toFixed(1)} ${y.toFixed(1)}`;
      if (f) frontD += seg;
      else backD += seg;
      cur = f;
    } else {
      const seg = ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      if (f) frontD += seg;
      else backD += seg;
    }
    prev = [x, y];
  }

  const front: Bulb[] = [];
  const back: Bulb[] = [];
  let acc = GAP;
  let placed = 0;
  for (let i = 1; i < samples.length; i++) {
    const [x0, y0] = samples[i - 1];
    const [x1, y1, f1] = samples[i];
    acc += Math.hypot(x1 - x0, y1 - y0);
    if (acc >= GAP) {
      acc = 0;
      const bulb: Bulb = { x: x1, y: y1, delay: -(jitter(placed) * SPEED), color: COLORS[placed % COLORS.length] };
      (f1 ? front : back).push(bulb);
      placed++;
    }
  }

  return { W, H, frontD, backD, front, back };
}

function bulbStyle(b: Bulb): CSSProperties {
  return {
    left: b.x,
    top: b.y,
    width: BW,
    height: BW,
    ["--hk-dur" as string]: `${SPEED}s`,
    ["--hk-delay" as string]: `${b.delay}s`,
    ["--hk-static" as string]: b.color,
  } as CSSProperties;
}

const layerBase: CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  top: -MT,
  bottom: -MT,
  pointerEvents: "none",
};

const svgStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  overflow: "visible",
};

export function GarlandLayer({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const [size, setSize] = useState<{ W: number; pillH: number } | null>(null);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const W = el.clientWidth;
      const pillH = el.clientHeight;
      setSize((prev) => (prev && prev.W === W && prev.pillH === pillH ? prev : { W, pillH }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [targetRef]);

  const geo = useMemo(() => (size && size.W > 0 ? compute(size.W, size.pillH) : null), [size]);

  if (!geo) return null;
  const viewBox = `0 0 ${geo.W} ${geo.H}`;

  return (
    <>
      {/* strands wrapping around the back — behind the pill's frosted bg */}
      <div aria-hidden style={{ ...layerBase, zIndex: 1 }}>
        <svg viewBox={viewBox} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.backD} strokeWidth={ROPE} />
        </svg>
        {geo.back.map((b, i) => (
          <span key={i} className="hk-bulb hk-bulb-back" style={bulbStyle(b)} />
        ))}
      </div>

      {/* strands crossing the front face — above the bg, under the text */}
      <div aria-hidden style={{ ...layerBase, zIndex: 3 }}>
        <svg viewBox={viewBox} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.frontD} strokeWidth={ROPE} />
        </svg>
        {geo.front.map((b, i) => (
          <span key={i} className="hk-bulb" style={bulbStyle(b)} />
        ))}
      </div>
    </>
  );
}
