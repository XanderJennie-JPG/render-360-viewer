import { getCrm } from "@/lib/crm";
import { RateLimit, validateLead } from "@/lib/leads";

export const dynamic = "force-dynamic";
const limit = new RateLimit();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!limit.allow(ip)) return Response.json({ error: "Too many enquiries. Please try again later." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const crm = getCrm();
  const projectId = typeof body?.projectId === "string" ? body.projectId : "";
  const units = projectId ? await crm.listUnits(projectId) : [];
  const result = validateLead(body, units.map((u) => u.id));
  if ("spam" in result) return Response.json({ ok: true }); // look successful to bots
  if ("error" in result) return Response.json({ error: result.error }, { status: 400 });
  if (!(await crm.getProject(result.lead.projectId))) return Response.json({ error: "Unknown project." }, { status: 404 });
  try {
    const { id } = await crm.createLead(result.lead);
    return Response.json({ ok: true, id, source: crm.source });
  } catch {
    return Response.json({ error: "Couldn't send your enquiry right now. Please try again." }, { status: 502 });
  }
}
