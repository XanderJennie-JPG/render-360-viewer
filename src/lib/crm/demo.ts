import data from "../../data/demo.json" with { type: "json" };
import type { Crm, Lead, Project, Unit } from "./types.ts";

/** Sample data for the public demo. Enquiries are kept in memory only and capped. */
export class DemoCrm implements Crm {
  readonly source = "demo" as const;
  readonly leads: (Lead & { id: string; at: string })[] = [];

  async listProjects(): Promise<Project[]> {
    return data.projects as Project[];
  }
  async getProject(id: string): Promise<Project | null> {
    return (data.projects as Project[]).find((p) => p.id === id) ?? null;
  }
  async listUnits(projectId: string): Promise<Unit[]> {
    return ((data.units as Record<string, Unit[]>)[projectId] ?? []).map((u) => ({ ...u }));
  }
  async createLead(lead: Lead): Promise<{ id: string }> {
    const id = `demo-${Date.now().toString(36)}`;
    this.leads.push({ ...lead, id, at: new Date().toISOString() });
    if (this.leads.length > 200) this.leads.shift();
    return { id };
  }
}
