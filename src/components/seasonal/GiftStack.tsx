"use client";

// Seasonal decoration — a small stack of wrapped gift boxes shown next to the
// "Hikoya" wordmark in the header through winter (December–February, viewer's
// local time) and gone the rest of the year; it comes back on its own each
// December with no code change (same window as SnowLayer).
//
// Pure CSS/markup, NO animation and NO images: each box is a few nested divs
// (body, lid highlight, cross ribbon) and the top box carries a little bow made
// of two rotated loops + a knot. Colours are variant B (the one chosen): gold /
// pink / violet boxes with contrasting ribbons, tuned to the site's purple theme.
//
// SSR renders nothing (the winter check runs after mount, client-only) which is
// fine for a decoration and avoids any hydration mismatch — same approach as
// SnowLayer. aria-hidden: it carries no meaning for assistive tech.
import { useEffect, useState } from "react";
import { clsx } from "clsx";

// Winter = December, January, February (matches SnowLayer).
function isWinter(d: Date): boolean {
  const m = d.getMonth();
  return m === 11 || m === 0 || m === 1;
}

type GiftProps = {
  w: number;
  h: number;
  box: string;
  ribbon: string;
  z: number;
  bow?: boolean;
};

function Gift({ w, h, box, ribbon, z, bow }: GiftProps) {
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        zIndex: z,
        background: box,
        borderRadius: 3,
        boxShadow:
          "inset 0 -3px 0 rgba(0,0,0,.14), inset 0 2px 0 rgba(255,255,255,.12)",
      }}
    >
      {/* lid highlight strip */}
      <div
        style={{
          position: "absolute",
          left: -1,
          right: -1,
          top: 0,
          height: 6,
          background: box,
          filter: "brightness(1.18)",
          borderRadius: "3px 3px 0 0",
        }}
      />
      {/* horizontal ribbon, along the lid line */}
      <div
        style={{
          position: "absolute",
          left: -1,
          right: -1,
          top: 4,
          height: 6,
          background: ribbon,
          zIndex: 1,
        }}
      />
      {/* vertical ribbon */}
      <div
        style={{
          position: "absolute",
          top: -3,
          bottom: 0,
          left: "50%",
          width: 6,
          transform: "translateX(-50%)",
          background: ribbon,
          zIndex: 2,
          boxShadow: "inset -1px 0 0 rgba(0,0,0,.12)",
        }}
      />
      {/* bow (top box only): two loops + a knot */}
      {bow && (
        <div
          style={{
            position: "absolute",
            top: -8,
            left: "50%",
            transform: "translateX(-50%)",
            width: 22,
            height: 11,
            zIndex: 3,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 10,
              height: 11,
              background: ribbon,
              borderRadius: "60% 60% 55% 55%",
              transform: "rotate(-22deg)",
              transformOrigin: "bottom right",
            }}
          />
          <span
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 10,
              height: 11,
              background: ribbon,
              borderRadius: "60% 60% 55% 55%",
              transform: "rotate(22deg)",
              transformOrigin: "bottom left",
            }}
          />
          <span
            style={{
              position: "absolute",
              top: 3,
              left: "50%",
              transform: "translateX(-50%)",
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: ribbon,
              filter: "brightness(.9)",
              zIndex: 4,
            }}
          />
        </div>
      )}
    </div>
  );
}

export function GiftStack({ className }: { className?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isWinter(new Date())) return; // only during winter; nothing otherwise
    // One-time client mount sync (date is only knowable in the browser without
    // risking a hydration mismatch), hence the scoped rule exception — same
    // pattern as SnowLayer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(true);
  }, []);

  if (!show) return null;

  return (
    <div
      // display (and its responsive hiding) is owned by the caller's className
      // — keep it out of the inline style, or inline display would beat the
      // `hidden sm:flex` classes and the stack would show on phones too.
      className={clsx("flex-col items-center", className)}
      aria-hidden
      style={{
        lineHeight: 0,
        filter: "drop-shadow(0 4px 6px rgba(0,0,0,.35))",
      }}
    >
      {/* top → bottom; smaller boxes sit in front (higher z) and overlap down */}
      <div style={{ marginBottom: -2 }}>
        <Gift w={22} h={14} box="#E8B64A" ribbon="#7C3AED" z={3} bow />
      </div>
      <div style={{ marginBottom: -2 }}>
        <Gift w={32} h={18} box="#E05FA0" ribbon="#FFE9B0" z={2} />
      </div>
      <Gift w={42} h={22} box="#6D4BD0" ribbon="#E8B64A" z={1} />
    </div>
  );
}
