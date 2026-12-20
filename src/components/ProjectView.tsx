"use client";

import { useEffect, useMemo, useState } from "react";
import type { Project, Unit, UnitStatus } from "@/lib/crm/types";
import { PanoramaViewer } from "./PanoramaViewer";
import { SpinViewer, type Hotspots } from "./SpinViewer";

const PILL: Record<UnitStatus, string> = {
  available: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  reserved: "bg-amber-50 text-amber-700 ring-amber-600/20",
  sold: "bg-stone-100 text-stone-500 ring-stone-500/20",
};

export function ProjectView({ project, initialUnits, compact = false }: { project: Project; initialUnits: Unit[]; compact?: boolean }) {
  const [units, setUnits] = useState(initialUnits);
  const [hotspots, setHotspots] = useState<Hotspots | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<"exterior" | "interior">("exterior");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  useEffect(() => {
    fetch(`${project.spin.baseUrl}/hotspots.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setHotspots)
      .catch(() => setHotspots(null));
  }, [project.spin.baseUrl]);

  // Availability comes from the CRM; refresh it every minute while the page is open.
  useEffect(() => {
    const t = setInterval(() => {
      fetch(`/api/projects/${project.id}/units`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j?.units && setUnits(j.units))
        .catch(() => {});
    }, 60_000);
    return () => clearInterval(t);
  }, [project.id]);

  const statusById = useMemo(() => Object.fromEntries(units.map((u) => [u.id, u.status])), [units]);
  const money = useMemo(() => new Intl.NumberFormat("en-GB", { style: "currency", currency: project.currency, maximumFractionDigits: 0 }), [project.currency]);
  const unit = units.find((u) => u.id === selected) ?? null;
  const list = onlyAvailable ? units.filter((u) => u.status === "available") : units;

  return (
    <div className={`grid gap-6 ${compact ? "" : "lg:grid-cols-[1fr_340px]"}`}>
      <div>
        {project.interior && (
          <div className="mb-3 inline-flex rounded-xl bg-stone-200/70 p-1 text-sm">
            {(["exterior", "interior"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 font-medium ${tab === t ? "bg-white shadow-sm" : "text-stone-600"}`}>
                {t === "exterior" ? "Exterior 360°" : "Interior 360°"}
              </button>
            ))}
          </div>
        )}
        {tab === "exterior" || !project.interior ? (
          <SpinViewer spin={project.spin} hotspots={hotspots} statusById={statusById} selected={selected} onSelect={setSelected} />
        ) : (
          <PanoramaViewer baseUrl={project.interior.baseUrl} label={project.interior.label} />
        )}
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-500">
          {(["available", "reserved", "sold"] as const).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${s === "available" ? "bg-emerald-500" : s === "reserved" ? "bg-amber-500" : "bg-stone-400"}`} />
              {s[0].toUpperCase() + s.slice(1)} ({units.filter((u) => u.status === s).length})
            </span>
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-stone-200 bg-white">
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <h2 className="font-semibold">Units</h2>
            <label className="flex items-center gap-2 text-xs text-stone-600">
              <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="accent-stone-900" />
              Available only
            </label>
          </div>
          <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
            {list.map((u) => (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(u.id);
                    setTab("exterior");
                  }}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-stone-50 ${selected === u.id ? "bg-stone-100" : ""}`}
                >
                  <span className="w-8 font-semibold">{u.id}</span>
                  <span className="flex-1 text-stone-500">
                    {u.bedrooms} bed · {u.areaM2} m²
                  </span>
                  <span className="tabular-nums">{u.status === "sold" ? "—" : money.format(u.price)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${PILL[u.status]}`}>{u.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <Enquiry projectId={project.id} unit={unit} />
      </aside>
    </div>
  );
}

function Enquiry({ projectId, unit }: { projectId: string; unit: Unit | null }) {
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" | "error"; msg?: string }>({ kind: "idle" });
  if (state.kind === "sent")
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
        <b>Thanks!</b> {state.msg}
        <button type="button" className="mt-2 block text-emerald-900 underline" onClick={() => setState({ kind: "idle" })}>
          Send another enquiry
        </button>
      </div>
    );
  const disabled = unit?.status === "sold";
  return (
    <form
      className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setState({ kind: "sending" });
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId, unitId: unit?.id, name: f.get("name"), email: f.get("email"), message: f.get("message"), website: f.get("website") }),
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) return setState({ kind: "error", msg: j.error ?? "Something went wrong." });
        setState({ kind: "sent", msg: j.source === "demo" ? "In this demo the enquiry is kept in memory; in production it goes to the CRM as a new lead." : "Your enquiry has been sent. We'll be in touch soon." });
      }}
    >
      <h2 className="font-semibold">{unit ? `Ask about unit ${unit.id}` : "Ask about this project"}</h2>
      {disabled && <p className="text-xs text-stone-500">This unit is sold, but you can still ask about similar ones.</p>}
      <input name="name" required minLength={2} placeholder="Name" className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      <input name="email" type="email" required placeholder="Email" className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      <textarea name="message" rows={2} placeholder="Message (optional)" className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state.kind === "error" && <p className="text-xs text-red-600">{state.msg}</p>}
      <button type="submit" disabled={state.kind === "sending"} className="w-full rounded-lg bg-stone-900 py-2 text-sm font-medium text-white disabled:opacity-60">
        {state.kind === "sending" ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
