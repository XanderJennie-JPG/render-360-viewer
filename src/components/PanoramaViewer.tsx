"use client";

import { useEffect, useRef, useState } from "react";

const FACES = [
  ["front", "rotateY(0deg)"],
  ["right", "rotateY(-90deg)"],
  ["back", "rotateY(180deg)"],
  ["left", "rotateY(90deg)"],
  ["up", "rotateX(-90deg)"],
  ["down", "rotateX(90deg)"],
] as const;

const FACE = 1536; // px, matches the rendered face size so each face shows at its own resolution

/**
 * Interior 360° built from six rendered cube faces placed with CSS 3D transforms. The browser
 * shows the JPEGs directly, so there is no WebGL texture limit or shader resampling.
 */
export function PanoramaViewer({ baseUrl, label }: { baseUrl: string; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(500);
  const [yaw, setYaw] = useState(35);
  const [pitch, setPitch] = useState(-8);
  const [fov, setFov] = useState(80);
  const [loaded, setLoaded] = useState(0);
  const [touched, setTouched] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver(() => wrap.current && setH(wrap.current.clientHeight));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (touched || loaded < 6) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      setYaw((y) => y + (t - last) * 0.004);
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [touched, loaded]);

  const persp = h / 2 / Math.tan((fov * Math.PI) / 360);
  const degPerPx = fov / h;

  return (
    <div
      ref={wrap}
      className="relative aspect-video w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-stone-800 active:cursor-grabbing"
      style={{ perspective: `${persp}px` }}
      onPointerDown={(e) => {
        setTouched(true);
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        setYaw((y) => y - (e.clientX - d.x) * degPerPx);
        setPitch((p) => Math.max(-85, Math.min(85, p + (e.clientY - d.y) * degPerPx)));
        d.x = e.clientX;
        d.y = e.clientY;
      }}
      onPointerUp={() => (drag.current = null)}
      onWheel={(e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        setTouched(true);
        setFov((f) => Math.max(35, Math.min(100, f + e.deltaY * 0.15)));
      }}
      role="img"
      aria-label={`Interior 360° view: ${label}`}
    >
      <div
        className="absolute left-1/2 top-1/2"
        style={{ transformStyle: "preserve-3d", transform: `translateZ(${persp}px) rotateX(${pitch}deg) rotateY(${yaw}deg)` }}
      >
        {FACES.map(([name, rot]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={name}
            src={`${baseUrl}/${name}.jpg`}
            alt=""
            draggable={false}
            onLoad={() => setLoaded((n) => n + 1)}
            className="absolute max-w-none"
            style={{
              width: FACE + 2,
              height: FACE + 2,
              left: -(FACE + 2) / 2,
              top: -(FACE + 2) / 2,
              backfaceVisibility: "hidden",
              transform: `${rot} translateZ(${-FACE / 2}px)`,
            }}
          />
        ))}
      </div>
      {loaded < 6 && <div className="absolute inset-0 grid place-items-center text-sm text-white/80">Loading 360°…</div>}
      <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1 text-xs text-white">{label}</div>
      <div className="absolute bottom-4 right-4 flex overflow-hidden rounded-lg bg-white/90 text-sm shadow">
        <button type="button" className="px-2.5 py-1 hover:bg-white" onClick={() => (setTouched(true), setFov((f) => Math.min(100, f + 10)))} aria-label="Zoom out">−</button>
        <button type="button" className="border-l border-stone-300 px-2.5 py-1 hover:bg-white" onClick={() => (setTouched(true), setFov((f) => Math.max(35, f - 10)))} aria-label="Zoom in">+</button>
      </div>
    </div>
  );
}
