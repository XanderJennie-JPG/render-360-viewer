import { DemoCrm } from "./demo.ts";
import { RestCrm } from "./rest.ts";
import type { Crm } from "./types.ts";

let crm: Crm | null = null;

/** The client's CRM when CRM_BASE_URL is set, otherwise the built-in sample data. */
export function getCrm(): Crm {
  if (crm) return crm;
  const base = process.env.CRM_BASE_URL;
  const key = process.env.CRM_API_KEY;
  crm = base && key ? new RestCrm({ baseUrl: base, apiKey: key, mediaBase: process.env.MEDIA_BASE_URL }) : new DemoCrm();
  return crm;
}
