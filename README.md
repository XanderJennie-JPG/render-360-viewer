# Render 360° viewer

A 360° viewer for architectural renders, built with Next.js, React and Tailwind CSS:

- **Exterior spin:** drag to turn the building through a sequence of rendered frames, with inertia, zoom, keyboard control and full screen. Neighbouring frames are blended while it turns, so motion looks continuous rather than stepping from render to render.
- **Unit hotspots** follow each apartment as the building turns, coloured by live status (available, reserved, sold). Selecting a unit in the list turns the building to show it.
- **Interior 360°:** look around a room built from six rendered cube faces.
- **CRM integration over REST:** projects, units and live availability come from the CRM, and enquiries go back to it as leads.
- **Embeddable:** `/embed/<project>` is a bare version for an `<iframe>` on an existing website.

The demo's renders were made for it in Blender from a procedural scene (`scripts/blender`). The units come from a built-in stand-in for a CRM.

## Why no WebGL

WebGL viewers upload renders as textures. Large images get downscaled to the GPU's texture limit, compressed, or mipmapped, which softens fine detail.

This viewer avoids that:

- **Exterior:** each frame is drawn with Canvas 2D straight from the JPEG, at the screen's pixel density.
- **Interior:** the cube faces are ordinary `<img>` elements placed with CSS 3D transforms.

In both cases the visitor sees the render's own pixels.

## How it fits together

```
CRM (REST)  ──>  lib/crm/rest.ts  ──>  Next.js server  ──>  viewer in the browser
                 maps fields to         pages + /api          spin, hotspots,
                 Project / Unit         (units, leads)        interior, enquiry
```

- `src/lib/crm/types.ts`: the viewer's own data model (Project, Unit, Lead).
- `src/lib/crm/rest.ts`: the only file that knows the CRM's endpoints and field names. Status words such as "For Sale", "Booked" or "Closed" are mapped onto available, reserved and sold. Unknown values count as reserved, so a unit is never shown as free by mistake.
- `src/lib/crm/demo.ts`: sample data used when no CRM is configured.
- `src/app/api/projects/[id]/units`: live availability. The viewer refreshes it every minute.
- `src/app/api/leads`: validated enquiries, with a honeypot field and a per-visitor rate limit, sent to the CRM.

The CRM API key stays on the server and never reaches the browser.

## Run it

```bash
pnpm install
pnpm dev      # sample data, no configuration needed
pnpm test
```

To connect a CRM, copy `.env.example` to `.env.local` and set `CRM_BASE_URL` and `CRM_API_KEY`. Then adjust the paths and the `map*` functions in `src/lib/crm/rest.ts` to the CRM's API.

## Adding a project's renders

Each project needs:

- `spin/000.jpg … NNN.jpg`: one frame per step around the building. The demo uses 72 frames (5° steps); more frames look smoother, at the cost of download size.
- `spin/hotspots.json`: where each unit appears on each frame. Render tools can export this from 3D anchor points, as `scripts/blender/exterior.py` does.
- Optionally `interior/front|right|back|left|up|down.jpg`: six 90° cube faces.

Renders can live in `public/projects/<id>/` or on a CDN (`MEDIA_BASE_URL`, or media URLs stored in the CRM).

To rebuild the demo renders (Blender 4+, about 75 minutes on an M-series Mac):

```bash
pnpm render
```

## License

MIT
