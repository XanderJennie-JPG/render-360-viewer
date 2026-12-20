import Link from "next/link";
import { getCrm } from "@/lib/crm";
import { DemoBanner } from "@/components/DemoBanner";

export const dynamic = "force-dynamic";

export default async function Home() {
  const crm = getCrm();
  const projects = await crm.listProjects();
  const counts = await Promise.all(projects.map(async (p) => (await crm.listUnits(p.id)).filter((u) => u.status === "available").length));
  return (
    <>
      <DemoBanner source={crm.source} />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight">Projects</h1>
        <p className="mt-1 text-stone-500">Pick a project to explore it in 360°.</p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {projects.map((p, i) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="group overflow-hidden rounded-2xl border border-stone-200 bg-white transition hover:shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${p.spin.baseUrl}/003.jpg`} alt="" className="aspect-video w-full object-cover transition group-hover:scale-[1.02]" />
              <div className="flex items-end justify-between p-5">
                <div>
                  <h2 className="text-lg font-semibold">{p.name}</h2>
                  <p className="text-sm text-stone-500">
                    {p.location} · {p.summary}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">{counts[i]} available</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
