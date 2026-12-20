import { test } from "node:test";
import assert from "node:assert/strict";
import { DemoCrm } from "./crm/demo.ts";
import { mapStatus, RestCrm } from "./crm/rest.ts";
import { bestFrameFor, between, positionsAt } from "./hotspots.ts";
import { RateLimit, validateLead } from "./leads.ts";

function fakeFetch(routes: Record<string, unknown>, calls: { url: string; init?: RequestInit }[] = []) {
  return async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const key = `${init?.method ?? "GET"} ${url}`;
    if (!(key in routes)) return new Response("not found", { status: 404 });
    const body = routes[key];
    return body instanceof Response ? body : Response.json(body);
  };
}

test("REST adapter maps the CRM's fields and sends the API key", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const crm = new RestCrm({
    baseUrl: "https://crm.example.com/api/",
    apiKey: "k123",
    mediaBase: "https://cdn.example.com/renders",
    fetch: fakeFetch(
      {
        "GET https://crm.example.com/api/projects": { data: [{ slug: "oak", title: "Oak House", city: "Pune", description: "Eight homes", media: { spin_frames: 72 } }] },
        "GET https://crm.example.com/api/projects/oak/units": [
          { unit_number: "101", floor: "1", beds: 2, area: 80.5, list_price: "250000", status: "For Sale" },
          { unit_number: "102", floor: 1, beds: 3, area: 95, list_price: 300000, status: "Booked" },
        ],
      },
      calls,
    ),
  });
  const [p] = await crm.listProjects();
  assert.equal(p.id, "oak");
  assert.equal(p.name, "Oak House");
  assert.deepEqual(p.spin, { baseUrl: "https://cdn.example.com/renders/oak/spin", frames: 72, width: 1920, height: 1080 });
  const units = await crm.listUnits("oak");
  assert.deepEqual(units[0], { id: "101", floor: 1, bedrooms: 2, areaM2: 80.5, price: 250000, status: "available" });
  assert.equal(units[1].status, "reserved");
  assert.equal(new Headers(calls[0].init?.headers).get("authorization"), "Bearer k123");
});

test("REST adapter: missing project is null, server errors throw", async () => {
  const crm = new RestCrm({ baseUrl: "https://crm.test", apiKey: "k", fetch: fakeFetch({ "GET https://crm.test/projects": new Response("boom", { status: 500 }) }) });
  assert.equal(await crm.getProject("nope"), null);
  await assert.rejects(crm.listProjects(), /failed with 500/);
});

test("REST adapter posts leads in the CRM's format", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const crm = new RestCrm({ baseUrl: "https://crm.test", apiKey: "k", fetch: fakeFetch({ "POST https://crm.test/leads": { id: 991 } }, calls) });
  const r = await crm.createLead({ projectId: "oak", unitId: "101", name: "Ana", email: "ana@example.com" });
  assert.equal(r.id, "991");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { project_id: "oak", unit_number: "101", name: "Ana", email: "ana@example.com", source: "360-viewer" });
});

test("unknown statuses are never shown as available", () => {
  assert.equal(mapStatus("Available"), "available");
  assert.equal(mapStatus("SOLD"), "sold");
  assert.equal(mapStatus("on hold"), "reserved");
  assert.equal(mapStatus(undefined), "reserved");
});

test("demo CRM serves sample projects and keeps leads in memory", async () => {
  const crm = new DemoCrm();
  assert.equal((await crm.listProjects()).length, 2);
  assert.equal((await crm.listUnits("linden-court")).length, 6);
  assert.equal(await crm.getProject("missing"), null);
  await crm.createLead({ projectId: "linden-court", name: "Ana", email: "a@b.co" });
  assert.equal(crm.leads.length, 1);
});

test("enquiries are validated", () => {
  const units = ["1A", "1B"];
  assert.deepEqual(validateLead({ projectId: "p", unitId: "1A", name: " Ana ", email: "ana@example.com" }, units), { lead: { projectId: "p", unitId: "1A", name: "Ana", email: "ana@example.com" } });
  assert.deepEqual(validateLead({ projectId: "p", name: "Ana", email: "nope" }, units), { error: "Please enter a valid email address." });
  assert.deepEqual(validateLead({ projectId: "p", unitId: "9Z", name: "Ana", email: "a@b.co" }, units), { error: "Unknown unit." });
  assert.deepEqual(validateLead({ projectId: "p", name: "Ana", email: "a@b.co", website: "http://spam" }, units), { spam: true });
});

test("rate limit allows a few enquiries per visitor, then resets", () => {
  let t = 0;
  const rl = new RateLimit(2, 1000, () => t);
  assert.ok(rl.allow("1.2.3.4") && rl.allow("1.2.3.4"));
  assert.equal(rl.allow("1.2.3.4"), false);
  assert.ok(rl.allow("5.6.7.8"));
  t = 1000;
  assert.ok(rl.allow("1.2.3.4"));
});

test("selecting a unit turns to the frame where it is most central", () => {
  const h = { frames: 3, units: ["1A", "1B"], positions: [[[0.9, 0.5], null], [[0.45, 0.5], [0.1, 0.4]], [null, [0.52, 0.4]]] as ([number, number] | null)[][] };
  assert.equal(bestFrameFor(h, "1A"), 1);
  assert.equal(bestFrameFor(h, "1B"), 2);
  assert.equal(bestFrameFor(h, "9Z"), null);
});

test("between two frames: wraps around the full turn", () => {
  assert.deepEqual(between(2.25, 4), { a: 2, b: 3, t: 0.25 });
  assert.deepEqual(between(3.5, 4), { a: 3, b: 0, t: 0.5 });
  assert.deepEqual(between(-0.5, 4), { a: 3, b: 0, t: 0.5 });
});

test("hotspots glide between frames and hide halfway when a unit goes out of view", () => {
  const h = { frames: 2, units: ["1A", "1B"], positions: [[[0.2, 0.4], [0.6, 0.5]], [[0.4, 0.4], null]] as ([number, number] | null)[][] };
  const at = positionsAt(h, 0.25);
  assert.ok(Math.abs(at[0]![0] - 0.25) < 1e-9 && at[0]![1] === 0.4);
  assert.deepEqual(at[1], [0.6, 0.5]);
  assert.equal(positionsAt(h, 0.75)[1], null);
});
