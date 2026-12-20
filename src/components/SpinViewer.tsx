"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SpinMedia, UnitStatus } from "@/lib/crm/types";
import { bestFrameFor, between, positionsAt, type Hotspots } from "@/lib/hotspots";

export type { Hotspots };

interface Props {
  spin: SpinMedia;
  hotspots: Hotspots | null;
  statusById: Record<string, UnitStatus>;
  selected: string | null;
  onSelect: (unitId: string) => void;
}

const STATUS_DOT: Record<UnitStatus, string> = {
  available: "bg-emerald-500 ring-emerald-200",
  reserved: "bg-amber-500 ring-amber-200",
  sold: "bg-stone-400 ring-stone-200",
};

const MAX_ZOOM = 3;
const frameUrl = (spin: SpinMedia, i: number) => `${spin.baseUrl}/${String(i).padStart(3, "0")}.jpg`;
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Load a quick first pass (every 6th frame) so dragging works almost at once, then fill in the rest. */
function loadOrder(frames: number): number[] {
  const first = Array.from({ length: Math.ceil(frames / 6) }, (_, k) => k * 6).filter((i) => i < frames);
  return [...first, ...Array.from({ length: frames }, (_, i) => i).filter((i) => i % 6 !== 0)];
}

export function SpinViewer({ spin, hotspots, statusById, selected, onSelect }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const [loaded, setLoaded] = useState(0);
  const [frame, setFrame] = useState(0); // float while animating
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 }); // view centre in image coordinates
  const [touched, setTouched] = useState(false);
  const drag = useRef<{ x: number; y: number; t: number; v: number; mode: "spin" | "pan" } | null>(null);
  const anim = useRef<number | null>(null);
  const frameRef = useRef(0);
  const degToFrames = (deg: number) => (deg * spin.frames) / 360;
  frameRef.current = frame;
  const frames = spin.frames;
  const shown = mod(Math.round(frame), frames);

  // Preload every frame.
  useEffect(() => {
    images.current = new Array(frames).fill(null);
    let alive = true;
    for (const i of loadOrder(frames)) {
      const img = new Image();
      img.decoding = "async";
      // Decode up front, so the first turn doesn't stutter while the browser unpacks JPEGs.
      img.onload = () =>
        img
          .decode()
          .catch(() => {})
          .then(() => {
            if (!alive) return;
            images.current[i] = img;
            setLoaded((n) => n + 1);
          });
      img.src = frameUrl(spin, i);
    }
    return () => {
      alive = false;
    };
  }, [spin, frames]);

  // The visible part of the image, given zoom and centre (kept inside the image).
  const view = useCallback(() => {
    const w = 1 / zoom;
    const x = Math.min(Math.max(center.x - w / 2, 0), 1 - w);
    const y = Math.min(Math.max(center.y - w / 2, 0), 1 - w);
    return { x, y, w };
  }, [zoom, center]);

  // Draw the nearest loaded frame. Canvas 2D copies the render's own pixels: no WebGL resampling.
  const draw = useCallback(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el) return;
    const dpr = window.devicePixelRatio || 1;
    const cw = Math.round(el.clientWidth * dpr);
    const ch = Math.round(((el.clientWidth * spin.height) / spin.width) * dpr);
    if (c.width !== cw || c.height !== ch) {
      c.width = cw;
      c.height = ch;
    }
    const { a, b, t } = between(frame, frames);
    const imgs = images.current;
    // While still loading, fall back to the nearest frame that has arrived.
    let base: HTMLImageElement | null = null;
    for (let d = 0; d < frames && !base; d++) base = imgs[mod(Math.round(frame) + d, frames)] ?? imgs[mod(Math.round(frame) - d, frames)];
    if (!base) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const v = view();
    const paint = (img: HTMLImageElement) =>
      ctx.drawImage(img, v.x * img.naturalWidth, v.y * img.naturalHeight, v.w * img.naturalWidth, v.w * img.naturalHeight, 0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = 1;
    // Between two frames, blend the next one over the current one, so turning looks continuous
    // instead of stepping from render to render.
    const A = imgs[a];
    const B = imgs[b];
    if (A && B && t > 0.01) {
      paint(A);
      ctx.globalAlpha = t;
      paint(B);
      ctx.globalAlpha = 1;
    } else paint(A ?? base);
  }, [frame, frames, spin.height, spin.width, view]);

  useEffect(draw, [draw, loaded]);
  useEffect(() => {
    const ro = new ResizeObserver(draw);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [draw]);

  const stop = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  // Slow turntable until the visitor touches the viewer.
  const ready = loaded >= frames;
  useEffect(() => {
    if (!ready || touched) return;
    // Own handle, so stopping the turntable never cancels a turn or coast that replaced it.
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      setFrame((f) => f + (t - last) * degToFrames(20) / 1000); // 20° per second
      last = t;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, touched]);

  // Turn to a frame along the shortest way round.
  const turnTo = useCallback(
    (target: number) => {
      stop();
      setTouched(true);
      const start = frameRef.current;
      let delta = mod(target - start, frames);
      if (delta > frames / 2) delta -= frames;
      const t0 = performance.now();
      const dur = 250 + Math.abs(delta) * (360 / frames) * 2.5; // 2.5 ms per degree
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        setFrame(start + delta * (1 - Math.pow(1 - k, 3)));
        if (k < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [frames],
  );

  // Come to rest on a whole frame: a blend that stays on screen would look like a double exposure.
  const settle = useCallback(() => turnTo(Math.round(frameRef.current)), [turnTo]);

  // Selecting a unit elsewhere (the list) turns the building to show it.
  useEffect(() => {
    if (!selected || !hotspots) return;
    const f = bestFrameFor(hotspots, selected);
    if (f === null) return;
    setZoom(1);
    setCenter({ x: 0.5, y: 0.5 });
    turnTo(f);
  }, [selected, hotspots, turnTo]);

  const onPointerDown = (e: React.PointerEvent) => {
    stop();
    setTouched(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), v: 0, mode: zoom > 1 && !e.shiftKey ? "pan" : "spin" };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = wrap.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const now = performance.now();
    if (d.mode === "spin") {
      const df = (-dx * frames) / (el.clientWidth * 1.4);
      const cap = degToFrames(0.2); // frames per ms, about 200° per second at most
      const instant = Math.max(-cap, Math.min(cap, df / Math.max(8, now - d.t)));
      d.v = d.v * 0.7 + instant * 0.3;
      setFrame((f) => f + df);
    } else {
      const w = 1 / zoom;
      setCenter((c) => ({ x: c.x - (dx / el.clientWidth) * w, y: c.y - (dy / el.clientHeight) * w }));
    }
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = now;
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.mode !== "spin") return;
    if (Math.abs(d.v) < degToFrames(0.04) || performance.now() - d.t > 80) return settle();
    let v = d.v;
    let last = performance.now();
    const coast = (t: number) => {
      const dt = t - last;
      last = t;
      v *= Math.pow(0.993, dt);
      setFrame((f) => f + v * dt);
      if (Math.abs(v) > degToFrames(0.02)) anim.current = requestAnimationFrame(coast);
      else settle();
    };
    anim.current = requestAnimationFrame(coast);
  };

  const zoomBy = (factor: number, at?: { x: number; y: number }) => {
    setZoom((z) => {
      const nz = Math.min(MAX_ZOOM, Math.max(1, z * factor));
      if (at) {
        const v = view();
        setCenter({ x: v.x + at.x * v.w, y: v.y + at.y * v.w });
      }
      if (nz === 1) setCenter({ x: 0.5, y: 0.5 });
      return nz;
    });
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey) return; // pinch on trackpads; plain scrolling keeps scrolling the page
    e.preventDefault();
    const r = wrap.current!.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.08 : 1 / 1.08, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = Math.max(1, Math.round(degToFrames(10)));
    if (e.key === "ArrowLeft") turnTo(Math.round(frame) - step);
    else if (e.key === "ArrowRight") turnTo(Math.round(frame) + step);
    else if (e.key === "+" || e.key === "=") zoomBy(1.25);
    else if (e.key === "-") zoomBy(0.8);
    else return;
    e.preventDefault();
  };

  const v = view();
  const row = hotspots ? positionsAt(hotspots, frame) : [];

  return (
    <div className="relative select-none">
      <div
        ref={wrap}
        tabIndex={0}
        role="img"
        aria-label={`360° view, frame ${shown + 1} of ${frames}. Drag or use the arrow keys to turn.`}
        className="relative w-full cursor-grab touch-none overflow-hidden rounded-2xl bg-stone-200 outline-none focus-visible:ring-2 focus-visible:ring-stone-900 active:cursor-grabbing"
        style={{ aspectRatio: `${spin.width} / ${spin.height}` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKey}
        onDoubleClick={(e) => {
          const r = wrap.current!.getBoundingClientRect();
          zoomBy(zoom > 1 ? 0 : 2, { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
        }}
      >
        <canvas ref={canvas} className="block h-full w-full" />
        {hotspots &&
          hotspots.units.map((id, i) => {
            const p = row[i];
            if (!p) return null;
            const x = (p[0] - v.x) / v.w;
            const y = (p[1] - v.y) / v.w;
            if (x < 0 || x > 1 || y < 0 || y > 1) return null;
            const status = statusById[id] ?? "reserved";
            const on = selected === id;
            return (
              <button
                key={id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onSelect(id)}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold shadow-md transition ${on ? "scale-110 bg-stone-900 text-white" : "bg-white/90 text-stone-900 hover:bg-white"}`}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                aria-label={`Unit ${id}, ${status}`}
              >
                <span className={`h-2 w-2 rounded-full ring-2 ${STATUS_DOT[status]}`} />
                {id}
              </button>
            );
          })}
        {!ready && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/10">
            <div className="h-full bg-stone-900 transition-all" style={{ width: `${(loaded / frames) * 100}%` }} />
          </div>
        )}
        {ready && !touched && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white">Drag to turn · double-click to zoom</div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={frames - 1}
          value={shown}
          onChange={(e) => {
            stop();
            setTouched(true);
            setFrame(Number(e.target.value));
          }}
          className="flex-1 accent-stone-900"
          aria-label="Rotation"
        />
        <span className="w-16 text-right text-xs tabular-nums text-stone-500">{Math.round((shown / frames) * 360)}°</span>
        <div className="flex overflow-hidden rounded-lg border border-stone-300 text-sm">
          <button type="button" className="px-2.5 py-1 hover:bg-stone-100 disabled:opacity-40" onClick={() => zoomBy(0.8)} disabled={zoom <= 1} aria-label="Zoom out">−</button>
          <button type="button" className="border-l border-stone-300 px-2.5 py-1 hover:bg-stone-100 disabled:opacity-40" onClick={() => zoomBy(1.25)} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in">+</button>
        </div>
        <button type="button" className="rounded-lg border border-stone-300 px-2.5 py-1 text-sm hover:bg-stone-100" onClick={() => wrap.current?.requestFullscreen?.()} aria-label="Full screen">⤢</button>
      </div>
    </div>
  );
}
