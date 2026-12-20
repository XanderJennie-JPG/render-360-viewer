import { notFound } from "next/navigation";
import { getCrm } from "@/lib/crm";
import { ProjectView } from "@/components/ProjectView";

export const dynamic = "force-dynamic";

/** Bare viewer for an <iframe> on the client's own website. */
export default async function Embed({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const crm = getCrm();
  const project = await crm.getProject(id);
  if (!project) notFound();
  return (
    <main className="p-3">
      <ProjectView project={project} initialUnits={await crm.listUnits(id)} compact />
    </main>
  );
}
