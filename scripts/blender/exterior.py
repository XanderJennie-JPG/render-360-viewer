"""Exterior turntable of a small apartment building, plus 2D hotspot positions per frame.

blender -b -P scripts/blender/exterior.py -- <out_dir> <frames> <width> <height> <samples> <mood> [only_frame]
mood: day | dusk
"""
import bpy, sys, math, json, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

sys.path.append(os.path.dirname(__file__))
from common import reset, mat, noise_mat, box, sky

args = sys.argv[sys.argv.index("--") + 1:]
OUT, FRAMES, W, H, SAMPLES, MOOD = args[0], int(args[1]), int(args[2]), int(args[3]), int(args[4]), args[5]
ONLY = int(args[6]) if len(args) > 6 and args[6] != "all" else None
FLOORS = int(os.environ.get("FLOORS", "3"))

sc = reset()
sc.cycles.samples = SAMPLES
sc.render.resolution_x, sc.render.resolution_y = W, H

# Materials
concrete = mat("concrete", (0.72, 0.71, 0.68), 0.7)
dark = mat("dark-metal", (0.08, 0.085, 0.09), 0.35, 0.8)
glass = mat("glass", (0.55, 0.65, 0.7), 0.0, 0.0, 1.0, 1.5)
wood = noise_mat("wood", (0.36, 0.22, 0.12), (0.55, 0.36, 0.2), 3.0, 0.55, (1, 1, 12))
grass = noise_mat("grass", (0.09, 0.2, 0.05), (0.18, 0.32, 0.08), 2.0, 0.9)
paving = noise_mat("paving", (0.38, 0.37, 0.35), (0.5, 0.49, 0.46), 30.0, 0.8)
leaf = noise_mat("leaf", (0.06, 0.18, 0.04), (0.16, 0.3, 0.07), 6.0, 0.8)
bark = mat("bark", (0.18, 0.12, 0.08), 0.9)
interior_warm = mat("interior", (0.16, 0.14, 0.12), 0.8)
if MOOD == "dusk":
    em = interior_warm.node_tree.nodes["Principled BSDF"]
    em.inputs["Emission Color"].default_value = (1.0, 0.72, 0.4, 1)
    em.inputs["Emission Strength"].default_value = 0.45

# Ground
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, 0))
g = bpy.context.active_object
g.data.materials.append(grass)
box("plaza", (30, 22, 0.06), (0, 0, 0.03), paving)
for k in range(14):
    a = 2 * math.pi * k / 14
    bpy.ops.mesh.primitive_uv_sphere_add(radius=40, location=(170 * math.cos(a), 170 * math.sin(a), -22))
    h = bpy.context.active_object
    h.scale = (2.2, 1.4, 0.9)
    bpy.ops.object.shade_smooth()
    h.data.materials.append(grass)

# Building: 3 floors, 2 units per floor, balconies on the front (-Y) side
FW, FD, FH = 18.0, 11.0, 3.3
units = []
for f in range(FLOORS):
    z0 = 0.06 + f * FH
    box(f"slab{f}", (FW + 0.6, FD + 0.6, 0.35), (0, 0, z0 + 0.175), concrete, 0.03)
    box(f"glass{f}", (FW - 0.4, FD - 0.4, FH - 0.35), (0, 0, z0 + 0.35 + (FH - 0.35) / 2), glass)
    box(f"core{f}", (FW - 3.0, FD - 3.0, FH - 0.35), (0, 0, z0 + 0.35 + (FH - 0.35) / 2), interior_warm)
    box(f"ceil{f}", (FW - 0.5, FD - 0.5, 0.05), (0, 0, z0 + FH - 0.05), mat(f"ceilm{f}", (0.8, 0.78, 0.74), 0.8))
    for k in range(-8, 9, 2):  # window mullions
        for y in (-FD / 2 + 0.19, FD / 2 - 0.19):
            box(f"mul{f}{k}{y}", (0.06, 0.06, FH - 0.35), (k, y, z0 + 0.35 + (FH - 0.35) / 2), dark)
    for k in range(-4, 5, 2):
        for x in (-FW / 2 + 0.19, FW / 2 - 0.19):
            box(f"mulx{f}{k}{x}", (0.06, 0.06, FH - 0.35), (x, k, z0 + 0.35 + (FH - 0.35) / 2), dark)
    for i, x in enumerate((-FW / 4, FW / 4)):
        bz = z0 + 0.35
        box(f"balc{f}{i}", (FW / 2 - 1.2, 2.2, 0.25), (x, -FD / 2 - 1.1, z0 + 0.12), concrete, 0.02)
        box(f"rail{f}{i}", (FW / 2 - 1.2, 0.04, 1.0), (x, -FD / 2 - 2.18, bz + 0.5), glass)
        box(f"railtop{f}{i}", (FW / 2 - 1.2, 0.08, 0.05), (x, -FD / 2 - 2.18, bz + 1.02), dark)
        units.append({"id": f"{f + 1}{'AB'[i]}", "floor": f + 1, "anchor": (x, -FD / 2 - 1.1, bz + 1.4)})
    # wooden fins on the long sides
    for k in range(-8, 9, 2):
        box(f"fin{f}{k}", (0.12, 0.5, FH - 0.35), (k, FD / 2 + 0.25, z0 + 0.35 + (FH - 0.35) / 2), wood)
    for side in (-1, 1):
        for k in range(-4, 5, 2):
            box(f"sfin{f}{side}{k}", (0.5, 0.12, FH - 0.35), (side * (FW / 2 + 0.25), k, z0 + 0.35 + (FH - 0.35) / 2), wood)
top = 0.06 + FLOORS * FH
box("roof", (FW + 0.6, FD + 0.6, 0.45), (0, 0, top + 0.225), concrete, 0.03)
box("entrance", (3.0, 0.3, 2.6), (0, -FD / 2 - 0.2, 1.36), dark)

# Trees
for (x, y, s) in [(-13, -9, 1.0), (13, -8, 1.2), (-12, 10, 1.1), (12, 9, 0.9), (0, 14, 1.3), (-17, 1, 0.9), (17, -1, 1.0)]:
    bpy.ops.mesh.primitive_cylinder_add(radius=0.18 * s, depth=3 * s, location=(x, y, 1.5 * s))
    bpy.context.active_object.data.materials.append(bark)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=2.0 * s, location=(x, y, 3.6 * s))
    c = bpy.context.active_object
    c.scale = (1, 1, 1.2)
    d = c.modifiers.new("d", "DISPLACE")
    tex = bpy.data.textures.new(f"t{x}{y}", "CLOUDS")
    tex.noise_scale = 0.6
    d.texture, d.strength = tex, 0.5
    bpy.ops.object.shade_smooth()
    c.data.materials.append(leaf)

# Light
if MOOD == "dusk":
    sun = sky(4, 200, 0.12)
    sun.data.energy = 1.2
    sun.data.color = (1.0, 0.55, 0.3)
else:
    sun = sky(38, 35, 0.3)
    sun.data.energy = 3.2
sc.view_settings.exposure = -0.6 if MOOD == "day" else -0.2

# Camera on an orbit around the building
bpy.ops.object.empty_add(location=(0, 0, 4.5))
pivot = bpy.context.active_object
bpy.ops.object.camera_add(location=(0, -34 - 3 * (FLOORS - 3), 7.5 + 1.5 * (FLOORS - 3)))
cam = bpy.context.active_object
cam.data.lens = 36
cam.parent = pivot
con = cam.constraints.new("TRACK_TO")
target = bpy.data.objects.new("target", None)
sc.collection.objects.link(target)
target.location = (0, 0, 1.4 * FLOORS)
con.target, con.track_axis, con.up_axis = target, "TRACK_NEGATIVE_Z", "UP_Y"
sc.camera = cam

os.makedirs(OUT, exist_ok=True)
hot = {"frames": FRAMES, "width": W, "height": H, "units": [u["id"] for u in units], "positions": []}
depsgraph = bpy.context.evaluated_depsgraph_get()
for i in range(FRAMES):
    pivot.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    cam_loc = cam.matrix_world.translation
    row = []
    for u in units:
        p = Vector(u["anchor"])
        v = world_to_camera_view(sc, cam, p)
        d = p - cam_loc
        hit, loc, *_ = sc.ray_cast(depsgraph, cam_loc, d.normalized(), distance=d.length - 0.3)
        visible = (not hit) and 0 < v.x < 1 and 0 < v.y < 1 and v.z > 0
        row.append([round(v.x, 4), round(1 - v.y, 4)] if visible else None)
    hot["positions"].append(row)
    if ONLY is None or ONLY == i:
        sc.render.filepath = os.path.join(OUT, f"{i:03d}.jpg")
        bpy.ops.render.render(write_still=True)
with open(os.path.join(OUT, "hotspots.json"), "w") as f:
    json.dump(hot, f)
print("DONE")
