"use client";

// Seasonal decoration for MOBILE (winter only) — two small "rope light" pieces
// that the desktop pill garland (GarlandLayer) can't cover on phones:
//
//  • GarlandEdge — a rope wound along the header's BOTTOM edge. The front half
//    dips just below the edge (over the page), the back half tucks up behind the
//    header's frosted background and is hidden by it.
//  • GarlandRing — a little ring of lights hugging the round floating menu
//    button (FAB).
//
// Both reuse the shared bulb styles + colour cycle from globals.css (.hk-bulb,
// @keyframes hk-garland) and the .hk-rope wire style. They render nothing until
// measured on the client, so SSR is empty (no hydration mismatch) — same as the
// other seasonal layers. Parents gate them on winter and on the mobile breakpoint.
import { useEffect, useMemo, useState, type CSSProperties, type RefObject } from "react";

const COLORS = ["#3b82f6", "#22c55e", "#ef4444", "#facc15", "#fb923c"];
const SPEED = 4.5;
const GAP = 10;
const BW = 6;
const ROPE = 3;

const EDGE_EXT = 16; // room below the header edge for the front bulbs
const EDGE_RM = 9; // how far the rope rises/falls around the edge
const EDGE_PITCH = 40; // horizontal distance per turn

type Bulb = { x: number; y: number; i: number };

function jitter(i: number): number {
  return ((i * 9301 + 49297) % 233280) / 233280;
}

function bulbStyle(b: Bulb): CSSProperties {
  return {
    left: b.x,
    top: b.y,
    width: BW,
    height: BW,
    ["--hk-dur" as string]: `${SPEED}s`,
    ["--hk-delay" as string]: `${-(jitter(b.i) * SPEED)}s`,
    ["--hk-static" as string]: COLORS[b.i % COLORS.length],
  } as CSSProperties;
}

const svgStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  overflow: "visible",
};

// ---------------------------------------------------------------- header edge

type EdgeGeo = { W: number; H: number; frontD: string; backD: string; front: Bulb[]; back: Bulb[] };

function computeEdge(W: number, headerH: number): EdgeGeo {
  const H = headerH + EDGE_EXT; // layer height (extends below the header)
  const edgeY = headerH; // the bottom edge in layer coords
  const xStart = 10;
  const xEnd = W - 10;
  const theta = (x: number) => -Math.PI / 2 + (2 * Math.PI * (x - xStart)) / EDGE_PITCH;
  const yAt = (x: number) => edgeY - EDGE_RM * Math.cos(theta(x));
  const belowEdge = (x: number) => Math.cos(theta(x)) < 0; // y > edge → front, over the page

  const step = 2.5;
  let frontD = "";
  let backD = "";
  let cur: boolean | null = null;
  let prev: [number, number] | null = null;
  const samples: Array<[number, number, boolean]> = [];

  for (let x = xStart; x <= xEnd + 0.1; x += step) {
    const y = yAt(x);
    const f = belowEdge(x);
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
      (f1 ? front : back).push({ x: x1, y: y1, i: placed });
      placed++;
    }
  }

  return { W, H, frontD, backD, front, back };
}

export function GarlandEdge({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      setSize((prev) => (prev && prev.W === W && prev.H === H ? prev : { W, H }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [targetRef]);

  const geo = useMemo(() => (size && size.W > 0 ? computeEdge(size.W, size.H) : null), [size]);
  if (!geo) return null;

  const vb = `0 0 ${geo.W} ${geo.H}`;
  const layer: CSSProperties = { position: "absolute", left: 0, right: 0, top: 0, bottom: -EDGE_EXT, pointerEvents: "none" };

  return (
    <>
      <div aria-hidden style={{ ...layer, zIndex: 1 }}>
        <svg viewBox={vb} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.backD} strokeWidth={ROPE} />
        </svg>
        {geo.back.map((b) => (
          <span key={b.i} className="hk-bulb hk-bulb-back" style={bulbStyle(b)} />
        ))}
      </div>
      <div aria-hidden style={{ ...layer, zIndex: 3 }}>
        <svg viewBox={vb} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.frontD} strokeWidth={ROPE} />
        </svg>
        {geo.front.map((b) => (
          <span key={b.i} className="hk-bulb" style={bulbStyle(b)} />
        ))}
      </div>
    </>
  );
}

// ------------------------------------------------------------------- FAB ring

type RingGeo = { D: number; off: number; frontD: string; backD: string; front: Bulb[]; back: Bulb[] };

function computeRing(S: number): RingGeo {
  const M = S / 2 + 12; // layer half-size (ring + margin)
  const D = 2 * M;
  const off = (D - S) / 2; // how far the layer extends beyond the button
  const CX = M;
  const CY = M;
  const Rf = S / 2 + 6; // ring radius, just outside the button

  const n = Math.max(10, Math.round((2 * Math.PI * Rf) / GAP));
  const front: Bulb[] = [];
  const back: Bulb[] = [];
  for (let i = 0; i < n; i++) {
    const ang = (2 * Math.PI * i) / n - Math.PI / 2;
    const x = CX + Rf * Math.cos(ang);
    const y = CY + Rf * Math.sin(ang);
    (Math.sin(ang) >= 0 ? front : back).push({ x, y, i });
  }

  const topArc = `M ${(CX - Rf).toFixed(1)} ${CY} A ${Rf} ${Rf} 0 0 1 ${(CX + Rf).toFixed(1)} ${CY}`;
  const botArc = `M ${(CX - Rf).toFixed(1)} ${CY} A ${Rf} ${Rf} 0 0 0 ${(CX + Rf).toFixed(1)} ${CY}`;
  return { D, off, frontD: botArc, backD: topArc, front, back };
}

export function GarlandRing({ targetRef }: { targetRef: RefObject<HTMLElement | null> }) {
  const [s, setS] = useState<number | null>(null);

  useEffect(() => {
    const el = targetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const S = el.clientWidth;
      setS((prev) => (prev === S ? prev : S));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [targetRef]);

  const geo = useMemo(() => (s && s > 0 ? computeRing(s) : null), [s]);
  if (!geo) return null;

  const vb = `0 0 ${geo.D} ${geo.D}`;
  const layer: CSSProperties = {
    position: "absolute",
    left: -geo.off,
    top: -geo.off,
    width: geo.D,
    height: geo.D,
    pointerEvents: "none",
  };

  return (
    <>
      <div aria-hidden style={{ ...layer, zIndex: 1 }}>
        <svg viewBox={vb} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.backD} strokeWidth={ROPE} />
        </svg>
        {geo.back.map((b) => (
          <span key={b.i} className="hk-bulb hk-bulb-back" style={bulbStyle(b)} />
        ))}
      </div>
      <div aria-hidden style={{ ...layer, zIndex: 3 }}>
        <svg viewBox={vb} preserveAspectRatio="none" style={svgStyle}>
          <path className="hk-rope" d={geo.frontD} strokeWidth={ROPE} />
        </svg>
        {geo.front.map((b) => (
          <span key={b.i} className="hk-bulb" style={bulbStyle(b)} />
        ))}
      </div>
    </>
  );
}
