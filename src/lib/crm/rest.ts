import type { Crm, Lead, Project, Unit, UnitStatus } from "./types.ts";

/**
 * Adapter for a CRM with a JSON REST API. Endpoints and field names differ per CRM, so they are
 * all in this file: point the paths and the map functions at the client's API and nothing else in
 * the app changes.
 *
 *   GET  {base}/projects             -> list of projects
 *   GET  {base}/projects/:id         -> one project
 *   GET  {base}/projects/:id/units   -> units with live status
 *   POST {base}/leads                -> create an enquiry
 */

type Raw = Record<string, unknown>;
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : v == null ? fallback : String(v));
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** CRMs use many words for the same status. Unknown values count as reserved: never show them as free. */
export function mapStatus(v: unknown): UnitStatus {
  const s = str(v).toLowerCase();
  if (["available", "free", "for sale", "open", "active"].includes(s)) return "available";
  if (["sold", "closed", "won", "unavailable"].includes(s)) return "sold";
  return "reserved";
}

export function mapUnit(r: Raw): Unit {
  return {
    id: str(r.unit_number ?? r.id),
    floor: num(r.floor),
    bedrooms: num(r.bedrooms ?? r.beds),
    areaM2: num(r.area_m2 ?? r.area),
    price: num(r.price ?? r.list_price),
    status: mapStatus(r.status),
  };
}

export function mapProject(r: Raw, mediaBase: string): Project {
  const id = str(r.slug ?? r.id);
  const media = (r.media ?? {}) as Raw;
  return {
    id,
    name: str(r.name ?? r.title),
    location: str(r.location ?? r.city),
    summary: str(r.description ?? r.summary),
    currency: str(r.currency, "EUR"),
    spin: {
      baseUrl: str(media.spin_url, `${mediaBase}/${id}/spin`),
      frames: num(media.spin_frames) || 36,
      width: num(media.width) || 1920,
      height: num(media.height) || 1080,
    },
    ...(media.interior_url ? { interior: { baseUrl: str(media.interior_url), label: str(media.interior_label, "Interior") } } : {}),
  };
}

export interface RestCrmOptions {
  baseUrl: string;
  apiKey: string;
  /** Where renders live when the CRM doesn't store media URLs (a CDN, or this app's /public). */
  mediaBase?: string;
  fetch?: FetchFn;
  timeoutMs?: number;
}

export class RestCrm implements Crm {
  readonly source = "rest" as const;
  private readonly base: string;
  private readonly key: string;
  private readonly mediaBase: string;
  private readonly fetchFn: FetchFn;
  private readonly timeoutMs: number;

  constructor(o: RestCrmOptions) {
    this.base = o.baseUrl.replace(/\/$/, "");
    this.key = o.apiKey;
    this.mediaBase = (o.mediaBase ?? "/projects").replace(/\/$/, "");
    this.fetchFn = o.fetch ?? fetch;
    this.timeoutMs = o.timeoutMs ?? 8000;
  }

  private async call(path: string, init: RequestInit = {}): Promise<unknown> {
    const res = await this.fetchFn(this.base + path, {
      ...init,
      headers: { Accept: "application/json", Authorization: `Bearer ${this.key}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`CRM ${init.method ?? "GET"} ${path} failed with ${res.status}`);
    return res.json();
  }

  /** Accepts a bare array or the common { data: [...] } envelope. */
  private list(body: unknown): Raw[] {
    const arr = Array.isArray(body) ? body : (body as Raw | null)?.data;
    return Array.isArray(arr) ? (arr as Raw[]) : [];
  }

  async listProjects() {
    return this.list(await this.call("/projects")).map((r) => mapProject(r, this.mediaBase));
  }
  async getProject(id: string) {
    const body = (await this.call(`/projects/${encodeURIComponent(id)}`)) as Raw | null;
    if (!body) return null;
    return mapProject((body.data as Raw) ?? body, this.mediaBase);
  }
  async listUnits(projectId: string) {
    return this.list(await this.call(`/projects/${encodeURIComponent(projectId)}/units`)).map(mapUnit);
  }
  async createLead(lead: Lead) {
    const body = (await this.call("/leads", {
      method: "POST",
      body: JSON.stringify({ project_id: lead.projectId, unit_number: lead.unitId, name: lead.name, email: lead.email, message: lead.message, source: "360-viewer" }),
    })) as Raw | null;
    return { id: str(body?.id ?? (body?.data as Raw | undefined)?.id) };
  }
}
