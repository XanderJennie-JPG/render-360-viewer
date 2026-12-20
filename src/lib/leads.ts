import { createHash } from "node:crypto";
import type { Lead } from "./crm/types.ts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Checks an enquiry from the public form. Returns the clean lead or an error for the visitor. */
export function validateLead(input: unknown, unitIds: string[]): { lead: Lead } | { error: string } | { spam: true } {
  const b = (input ?? {}) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim()) return { spam: true }; // hidden honeypot field
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 100) : "";
  const email = typeof b.email === "string" ? b.email.trim().slice(0, 200) : "";
  const message = typeof b.message === "string" ? b.message.trim().slice(0, 2000) : "";
  const projectId = typeof b.projectId === "string" ? b.projectId : "";
  const unitId = typeof b.unitId === "string" && b.unitId ? b.unitId : undefined;
  if (!projectId) return { error: "Missing project." };
  if (name.length < 2) return { error: "Please enter your name." };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address." };
  if (unitId && !unitIds.includes(unitId)) return { error: "Unknown unit." };
  return { lead: { projectId, unitId, name, email, ...(message ? { message } : {}) } };
}

/** Small per-visitor limit so the form can't be used to flood the CRM. IPs are hashed, never stored. */
export class RateLimit {
  private hits = new Map<string, number[]>();
  private readonly max: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  constructor(max = 5, windowMs = 10 * 60_000, now: () => number = Date.now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
  }
  allow(ip: string): boolean {
    const key = createHash("sha256").update(ip).digest("base64url");
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((h) => t - h < this.windowMs);
    if (recent.length >= this.max) return false;
    recent.push(t);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.hits.delete(this.hits.keys().next().value as string);
    return true;
  }
}
