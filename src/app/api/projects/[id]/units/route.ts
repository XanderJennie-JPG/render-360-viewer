import { getCrm } from "@/lib/crm";

export const dynamic = "force-dynamic";

/** Live unit status, so the viewer can refresh availability without reloading the page. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const crm = getCrm();
  if (!(await crm.getProject(id))) return Response.json({ error: "Unknown project." }, { status: 404 });
  return Response.json({ units: await crm.listUnits(id) }, { headers: { "Cache-Control": "no-store" } });
}
