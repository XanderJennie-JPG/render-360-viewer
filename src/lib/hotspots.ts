export interface Hotspots {
  frames: number;
  units: string[];
  /** positions[frame][unitIndex] = [x, y] in 0..1 image coordinates, or null when hidden behind the building. */
  positions: ([number, number] | null)[][];
}

/** Frame where a unit is visible and closest to the middle of the image. */
export function bestFrameFor(hotspots: Hotspots, unitId: string): number | null {
  const u = hotspots.units.indexOf(unitId);
  if (u < 0) return null;
  let best: number | null = null;
  let score = Infinity;
  hotspots.positions.forEach((row, f) => {
    const p = row[u];
    if (p && Math.abs(p[0] - 0.5) < score) {
      score = Math.abs(p[0] - 0.5);
      best = f;
    }
  });
  return best;
}

/** The two frames on either side of a fractional position, and how far it is between them (0..1). */
export function between(frame: number, frames: number): { a: number; b: number; t: number } {
  const f = ((frame % frames) + frames) % frames;
  const a = Math.floor(f);
  return { a, b: (a + 1) % frames, t: f - a };
}

/**
 * Hotspot positions at a fractional frame, so labels glide while the building turns.
 * A unit that is visible on only one of the two frames shows for the half of the step nearest to it.
 */
export function positionsAt(hotspots: Hotspots, frame: number): ([number, number] | null)[] {
  const { a, b, t } = between(frame, hotspots.positions.length);
  const ra = hotspots.positions[a] ?? [];
  const rb = hotspots.positions[b] ?? [];
  return hotspots.units.map((_, i) => {
    const p = ra[i] ?? null;
    const q = rb[i] ?? null;
    if (p && q) return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    return t < 0.5 ? p : q;
  });
}
