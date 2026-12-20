import type { Crm } from "@/lib/crm/types";

export function DemoBanner({ source }: { source: Crm["source"] }) {
  if (source !== "demo") return null;
  return (
    <div className="bg-stone-900 px-4 py-2 text-center text-xs text-stone-200">
      Demo: renders made for this demo in Blender, sample units from a built-in CRM stand-in. Connect a CRM API to show live data.
    </div>
  );
}
