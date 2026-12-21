"use client";
import { useEffect, useRef, useState } from "react";
import { readyArt } from "./card-art";
import { CardFace } from "./cards";
import type { FanScene } from "./fan-scene";

export function Brand({
  reduced,
  onShuffle,
}: {
  reduced: boolean;
  onShuffle: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<FanScene | null>(null);
  const [rendered, setRendered] = useState(false);
  useEffect(() => {
    let mounted = true;
    const element = canvas.current!;
    function fallback() {
      setRendered(false);
    }
    async function setup() {
      try {
        if (
          !element.getContext("webgl2", {
            alpha: true,
            antialias: true,
            powerPreference: "low-power",
          })
        )
          return;
        const [three] = await Promise.all([import("./fan-scene"), readyArt()]);
        if (!mounted) return;
        scene.current = three.mountFan(element, reduced);
        setRendered(true);
      } catch {
        if (mounted) fallback();
      }
    }
    element.addEventListener("webglcontextlost", fallback);
    void setup();
    return () => {
      mounted = false;
      element.removeEventListener("webglcontextlost", fallback);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [reduced]);
  return (
    <div className="brand">
      <div
        className="fan"
        aria-hidden="true"
        onPointerDown={() => {
          if (!reduced) {
            scene.current?.replay();
            onShuffle();
          }
        }}
      >
        {!rendered && (
          <div className="fan-fallback">
            {[25, 0, 50].map((card) => (
              <CardFace key={card} large card={card} />
            ))}
          </div>
        )}
        <canvas ref={canvas} className="fan-canvas" hidden={!rendered} />
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <i key={i} className={"glint glint-" + i} />
        ))}
      </div>
      <h1 className="wordmark">
        <span className="sr-only">Two Stacks</span>
      </h1>
    </div>
  );
}
