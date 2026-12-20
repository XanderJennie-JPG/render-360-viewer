// The viewer's own data model. Each CRM adapter maps its API's fields onto these types, so the
// viewer never depends on one CRM's field names.

export type UnitStatus = "available" | "reserved" | "sold";

export interface Unit {
  id: string;
  floor: number;
  bedrooms: number;
  areaM2: number;
  price: number;
  status: UnitStatus;
}

export interface SpinMedia {
  /** Folder or CDN prefix holding 000.jpg … NNN.jpg and hotspots.json. */
  baseUrl: string;
  frames: number;
  width: number;
  height: number;
}

export interface Project {
  id: string;
  name: string;
  location: string;
  summary: string;
  currency: string;
  spin: SpinMedia;
  /** Folder with front/right/back/left/up/down.jpg for the interior 360°. */
  interior?: { baseUrl: string; label: string };
}

export interface Lead {
  projectId: string;
  unitId?: string;
  name: string;
  email: string;
  message?: string;
}

export interface Crm {
  readonly source: "demo" | "rest";
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  listUnits(projectId: string): Promise<Unit[]>;
  createLead(lead: Lead): Promise<{ id: string }>;
}
