# LA MASCOTTE PRETE POUR MIXAMO : le maillage seul, en T-pose, en FBX avec ses textures
#
#   python3 -I tools/mixamo/preparer.py -- <clair.glb> <sortie.fbx> [apercu.png]
#
# Entree : un GLB du jeu remis en clair par tools/mixamo/decompresser.mjs.
# Les mascottes Tripo sont au repos les bras le long du corps (~22 degres de la verticale). Le
# rigging automatique de Mixamo veut un T-pose : bras colles au torse, il melange leurs poids et
# le torse suit les bras (les mouvements parasites). Ce script :
#   1. retire les objets parasites (l'« Icosphere » de Tripo, 42 sommets, hors du corps) ;
#   2. leve les bras a l'horizontale avec le squelette Tripo (epaule, coude et poignet alignes),
#      ecarte un peu les jambes, puis applique la pose au maillage ;
#   3. supprime le squelette : Mixamo refait un squelette complet (65 os, doigts compris) ;
#   4. exporte le FBX, textures incluses, a l'echelle 1 m = 1 unite, face a +Y (Mixamo : -Z avant).
# Avec un 3e argument, rend aussi un apercu PNG de face (Cycles, CPU) pour verifier la pose.
import bpy, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
src, sortie = args[0], args[1]
apercu = args[2] if len(args) > 2 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
scene = bpy.context.scene
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
meshes = [o for o in scene.objects if o.type == 'MESH']
corps = max(meshes, key=lambda o: len(o.data.vertices))
for o in meshes:
    if o is not corps:
        bpy.data.objects.remove(o, do_unlink=True)

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE')
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
bpy.context.view_layer.update()


def viser(nom, direction):
    """Tourne l'os `nom` (pose) pour que sa direction monde devienne `direction`."""
    pb = arm.pose.bones[nom]
    bpy.context.view_layer.update()
    m = arm.matrix_world @ pb.matrix
    actuelle = (arm.matrix_world @ pb.tail - arm.matrix_world @ pb.head).normalized()
    q = actuelle.rotation_difference(direction.normalized())
    nouvelle = q.to_matrix().to_4x4() @ m
    nouvelle.translation = m.translation
    pb.matrix = arm.matrix_world.inverted() @ nouvelle
    bpy.context.view_layer.update()


for c, sx in (('l', 1), ('r', -1)):
    # le personnage regarde -Y apres l'import glTF ; sa gauche est +X
    for os_ in ('upperarm_', 'lowerarm_', 'hand_'):
        viser(os_ + c, Vector((sx, 0, 0)))
    viser('thigh_' + c, Vector((sx * math.sin(math.radians(6)), 0, -1)))
    viser('calf_' + c, Vector((sx * math.sin(math.radians(6)), 0, -1)))

bpy.ops.object.mode_set(mode='OBJECT')
# appliquer la pose au maillage, puis oublier le squelette
bpy.context.view_layer.objects.active = corps
for mod in list(corps.modifiers):
    if mod.type == 'ARMATURE':
        bpy.ops.object.modifier_apply(modifier=mod.name)
corps.parent = None
corps.matrix_world = corps.matrix_world.copy()
bpy.data.objects.remove(arm, do_unlink=True)
for o in list(scene.objects):
    if o is not corps:
        bpy.data.objects.remove(o, do_unlink=True)
corps.vertex_groups.clear()

# pieds au sol, centre en X/Y
bpy.ops.object.select_all(action='DESELECT')
corps.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
zs = [v.co.z for v in corps.data.vertices]
xs = [v.co.x for v in corps.data.vertices]
ys = [v.co.y for v in corps.data.vertices]
dec = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)))
for v in corps.data.vertices:
    v.co -= dec
print('taille', round(max(zs) - min(zs), 3), 'envergure', round(max(xs) - min(xs), 3))

bpy.ops.export_scene.fbx(filepath=sortie, use_selection=True, object_types={'MESH'},
                         path_mode='COPY', embed_textures=True, apply_unit_scale=True,
                         axis_forward='-Z', axis_up='Y', mesh_smooth_type='FACE')
print('ecrit', sortie)

if apercu:
    h = max(zs) - min(zs)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(h, max(xs) - min(xs)) * 1.15
    cam.location = (0, -5, h / 2)
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.camera = cam
    lum = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    scene.collection.objects.link(lum)
    lum.rotation_euler = (math.radians(50), 0, math.radians(20))
    lum.data.energy = 3
    scene.world = bpy.data.worlds.new('w')
    scene.world.color = (0.8, 0.8, 0.8)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.device = 'CPU'
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.filepath = apercu
    bpy.ops.render.render(write_still=True)
    print('apercu', apercu)
