import Link from "next/link";
import { notFound } from "next/navigation";
import { getCrm } from "@/lib/crm";
import { DemoBanner } from "@/components/DemoBanner";
import { ProjectView } from "@/components/ProjectView";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const crm = getCrm();
  const project = await crm.getProject(id);
  if (!project) notFound();
  const units = await crm.listUnits(id);
  return (
    <>
      <DemoBanner source={crm.source} />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <Link href="/" className="text-sm text-stone-500 hover:text-stone-900">
          ← All projects
        </Link>
        <div className="mb-5 mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
            <p className="text-stone-500">
              {project.location} · {project.summary}
            </p>
          </div>
          <code className="rounded-lg bg-stone-200/70 px-2.5 py-1 text-xs text-stone-600">Embed: /embed/{project.id}</code>
        </div>
        <ProjectView project={project} initialUnits={units} />
      </main>
    </>
  );
}
