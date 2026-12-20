"""Interior living room rendered as six cube faces (90° each) for a no-WebGL 360° panorama.

blender -b -P scripts/blender/interior.py -- <out_dir> <size> <samples> [face]
"""
import bpy, sys, math, os

sys.path.append(os.path.dirname(__file__))
from common import reset, mat, noise_mat, box, sky

args = sys.argv[sys.argv.index("--") + 1:]
OUT, SIZE, SAMPLES = args[0], int(args[1]), int(args[2])
ONLY = args[3] if len(args) > 3 else None

sc = reset()
sc.cycles.samples = SAMPLES
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.cycles.max_bounces = 8

wall = mat("wall", (0.82, 0.8, 0.76), 0.85)
floor = noise_mat("oak", (0.42, 0.27, 0.15), (0.6, 0.42, 0.25), 2.5, 0.45, (1, 14, 1))
fabric = noise_mat("fabric", (0.28, 0.3, 0.32), (0.36, 0.38, 0.4), 80, 0.95)
rug = noise_mat("rug", (0.62, 0.58, 0.5), (0.72, 0.68, 0.6), 60, 1.0)
wood = noise_mat("walnut", (0.2, 0.12, 0.07), (0.32, 0.2, 0.12), 3, 0.4, (1, 1, 10))
black = mat("black", (0.03, 0.03, 0.03), 0.4, 0.6)
white = mat("white", (0.9, 0.9, 0.88), 0.3)
glass = mat("glass", (0.9, 0.95, 1.0), 0.0, 0.0, 1.0, 1.5)
leaf = noise_mat("leaf", (0.05, 0.2, 0.05), (0.15, 0.35, 0.08), 8, 0.7)
grass = noise_mat("grass", (0.1, 0.22, 0.06), (0.2, 0.34, 0.1), 2, 0.9)
art = noise_mat("art", (0.85, 0.45, 0.25), (0.15, 0.3, 0.45), 1.2, 0.6)
lampm = mat("lamp", (1, 0.9, 0.75), 0.5)
n = lampm.node_tree.nodes["Principled BSDF"]
n.inputs["Emission Color"].default_value = (1, 0.82, 0.6, 1)
n.inputs["Emission Strength"].default_value = 12

L, D, H = 8.0, 6.0, 2.9  # x, y, z; window wall at +Y
box("floor", (L, D, 0.1), (0, 0, -0.05), floor)
box("ceiling", (L, D, 0.1), (0, 0, H + 0.05), wall)
box("wall-back", (L, 0.2, H), (0, -D / 2 - 0.1, H / 2), wall)
box("wall-left", (0.2, D, H), (-L / 2 - 0.1, 0, H / 2), wall)
box("wall-right", (0.2, D, H), (L / 2 + 0.1, 0, H / 2), wall)
# window wall: sill, header and side piers around a 6 x 2.2 m opening
box("sill", (L, 0.2, 0.35), (0, D / 2 + 0.1, 0.175), wall)
box("header", (L, 0.2, H - 2.55), (0, D / 2 + 0.1, 2.55 + (H - 2.55) / 2), wall)
for x in (-3.5, 3.5):
    box(f"pier{x}", (1.0, 0.2, H), (x, D / 2 + 0.1, H / 2), wall)
box("pane", (6.0, 0.02, 2.2), (0, D / 2 + 0.1, 1.45), glass)
for x in (-1.5, 0, 1.5):
    box(f"frame{x}", (0.05, 0.08, 2.2), (x, D / 2 + 0.1, 1.45), black)
box("ground-out", (200, 200, 0.1), (0, 100 + D, -0.6), grass)

# Living area
box("rug", (3.2, 2.2, 0.02), (-1.2, 0.8, 0.01), rug)
box("sofa-base", (2.6, 0.95, 0.42), (-1.2, -0.5, 0.21), fabric, 0.05)
box("sofa-back", (2.6, 0.22, 0.45), (-1.2, -0.9, 0.62), fabric, 0.06)
for x in (-2.45, 0.05):
    box(f"sofa-arm{x}", (0.2, 0.95, 0.6), (x, -0.5, 0.3), fabric, 0.05)
box("table-top", (1.2, 0.65, 0.05), (-1.2, 0.8, 0.4), wood, 0.01)
for dx in (-0.5, 0.5):
    for dy in (-0.25, 0.25):
        box(f"leg{dx}{dy}", (0.04, 0.04, 0.38), (-1.2 + dx, 0.8 + dy, 0.19), black)
box("tv-console", (2.4, 0.4, 0.5), (-1.2, 2.6, 0.25), wood, 0.01)
# Dining
box("dining", (1.8, 0.9, 0.05), (2.2, -0.6, 0.75), wood, 0.01)
for dx in (-0.8, 0.8):
    box(f"dleg{dx}", (0.06, 0.8, 0.72), (2.2 + dx, -0.6, 0.36), black)
for dx in (-0.45, 0.45):
    for dy in (-0.75, 0.55):
        box(f"chair{dx}{dy}", (0.45, 0.45, 0.45), (2.2 + dx, -0.6 + dy, 0.225), white, 0.03)
# Kitchen along the back wall
box("kitchen", (3.4, 0.65, 0.9), (2.2, -D / 2 + 0.33, 0.45), white, 0.01)
box("worktop", (3.45, 0.68, 0.04), (2.2, -D / 2 + 0.34, 0.92), wood)
box("upper", (3.4, 0.35, 0.7), (2.2, -D / 2 + 0.18, 1.9), white, 0.01)
# Shelf and art
box("shelf", (0.35, 2.4, 1.8), (-L / 2 + 0.18, -1.2, 0.9), wood, 0.01)
for k, z in enumerate((0.45, 0.9, 1.35)):
    box(f"books{k}", (0.25, 1.2 - 0.3 * k, 0.28), (-L / 2 + 0.2, -1.2 + 0.4 * k, z + 0.14), mat(f"b{k}", ((0.6, 0.2, 0.15), (0.2, 0.35, 0.5), (0.8, 0.7, 0.4))[k], 0.7))
box("art", (0.03, 1.6, 1.0), (L / 2 - 0.02, 1.0, 1.6), art)
# Plant
bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=0.45, location=(3.2, 2.4, 0.225))
bpy.context.active_object.data.materials.append(white)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.55, location=(3.2, 2.4, 1.0))
p = bpy.context.active_object
p.scale = (1, 1, 1.3)
d = p.modifiers.new("d", "DISPLACE")
t = bpy.data.textures.new("pt", "CLOUDS")
t.noise_scale = 0.25
d.texture, d.strength = t, 0.25
p.data.materials.append(leaf)
# Pendant lamps over the dining table
for dx in (-0.5, 0.5):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.14, location=(2.2 + dx, -0.6, 1.75))
    bpy.ops.object.shade_smooth()
    bpy.context.active_object.data.materials.append(lampm)
    box(f"cord{dx}", (0.01, 0.01, 1.0), (2.2 + dx, -0.6, 2.4), black)

sun = sky(30, 160, 0.6)
sun.data.energy = 3.5
bpy.ops.object.light_add(type="AREA", location=(0, 0, H - 0.05))
a = bpy.context.active_object
a.data.size, a.data.energy, a.data.color = 5.0, 220, (1.0, 0.93, 0.85)

bpy.ops.object.camera_add(location=(0, 0.4, 1.5))
cam = bpy.context.active_object
cam.data.type = "PERSP"
cam.data.angle = math.pi / 2
cam.data.clip_start = 0.05
sc.camera = cam

FACES = {
    "front": (90, 0, 0),
    "right": (90, 0, -90),
    "back": (90, 0, 180),
    "left": (90, 0, 90),
    "up": (180, 0, 0),
    "down": (0, 0, 0),
}
os.makedirs(OUT, exist_ok=True)
for name, r in FACES.items():
    if ONLY and ONLY != name:
        continue
    cam.rotation_euler = tuple(math.radians(v) for v in r)
    sc.render.filepath = os.path.join(OUT, f"{name}.jpg")
    bpy.ops.render.render(write_still=True)
print("DONE")
