# LA MASCOTTE MIXAMO ASSEMBLEE : le personnage rigge + ses animations, en un seul GLB pour le jeu
#
#   python3 -I tools/mixamo/assembler.py -- <personnage.fbx> <sortie.glb> nom=anim.fbx [nom2=anim2.fbx ...]
#
# Ce qu'on telecharge sur Mixamo (docs/MASCOTTES_MIXAMO.md) :
#   - le personnage UNE fois : FBX Binary, « With Skin », pose T (sans animation) ;
#   - chaque animation : FBX Binary, « Without Skin », 30 images/s, « In Place » coche s'il existe.
# Toutes viennent du MEME personnage rigge par Mixamo : memes os, memes repos, aucune retouche.
#
# Ce que fait le script :
#   1. importe le personnage (squelette mixamorig, 65 os avec les doigts, et sa peau) ;
#   2. pour chaque animation : importe le FBX, reprend son action, la renomme du nom court donne
#      (« idle », « victoire ») et la range en piste NLA du personnage ; le squelette importe avec
#      elle est jete ;
#   3. « sur place » : si une animation avance malgre tout (pas de case In Place chez Mixamo pour
#      certains gestes), la derive horizontale des hanches est retiree — la droite qui va de la
#      premiere a la derniere image ; le balancement, lui, reste ;
#   4. exporte un GLB : une animation glTF par piste, 4 influences par sommet (three.js), textures
#      en PNG. Ensuite : optimiser-glb.mjs puis textures-ktx2.mjs, comme les autres modeles.
import bpy, sys, os

args = sys.argv[sys.argv.index('--') + 1:]
if len(args) < 3:
    print('usage : assembler.py -- <personnage.fbx> <sortie.glb> nom=anim.fbx ...')
    sys.exit(1)
perso, sortie, anims = args[0], args[1], [a.split('=', 1) for a in args[2:]]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30


def importer(chemin):
    avant = set(bpy.data.objects)
    actions_avant = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=chemin, automatic_bone_orientation=False, ignore_leaf_bones=True)
    nouveaux = [o for o in bpy.data.objects if o not in avant]
    actions = [a for a in bpy.data.actions if a not in actions_avant]
    return nouveaux, actions


objets, actions_perso = importer(perso)
arm = next(o for o in objets if o.type == 'ARMATURE')
arm.name = 'mascotte'
if arm.animation_data:
    arm.animation_data.action = None
for a in actions_perso:
    bpy.data.actions.remove(a)
arm.animation_data_create()

os_hanches = next((b.name for b in arm.data.bones if b.name.endswith('Hips')), None)


def sur_place(action):
    """Retire la derive horizontale des hanches (axes locaux X et Z : Y monte le long de l'os)."""
    if not os_hanches:
        return
    chemin = f'pose.bones["{os_hanches}"].location'
    courbes = []
    for c in getattr(action, 'fcurves', []) or []:
        courbes.append(c)
    # actions a emplacements (Blender 4.4+) : les courbes vivent dans les calques
    for calque in getattr(action, 'layers', []) or []:
        for bande in calque.strips:
            for sac in getattr(bande, 'channelbags', []):
                courbes.extend(sac.fcurves)
    for c in courbes:
        if c.data_path != chemin or c.array_index not in (0, 2) or len(c.keyframe_points) < 2:
            continue
        k = c.keyframe_points
        t0, v0 = k[0].co
        t1, v1 = k[-1].co
        if abs(v1 - v0) < 1e-6 or t1 == t0:
            continue
        for p in k:
            d = (p.co[0] - t0) / (t1 - t0) * (v1 - v0)
            p.co[1] -= d
            p.handle_left[1] -= d
            p.handle_right[1] -= d
        c.update()


for nom, chemin in anims:
    objs, actions = importer(chemin)
    source = next((o for o in objs if o.type == 'ARMATURE'), None)
    action = source.animation_data.action if source and source.animation_data else (actions[0] if actions else None)
    if action is None:
        print('pas d\'animation dans', chemin)
        sys.exit(2)
    if source and source.animation_data:
        slot = getattr(source.animation_data, 'action_slot', None)
    else:
        slot = None
    action.name = nom
    action.use_fake_user = True
    sur_place(action)
    piste = arm.animation_data.nla_tracks.new()
    piste.name = nom
    bande = piste.strips.new(nom, int(action.frame_range[0]), action)
    if slot is not None and hasattr(bande, 'action_slot'):
        try:
            bande.action_slot = slot
        except Exception:
            pass
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    debut, fin = action.frame_range
    print(f'{nom:16s} {int(fin - debut) + 1:4d} images  ({os.path.basename(chemin)})')

# les maillages restent attaches au squelette du personnage ; rien d'autre dans la scene
bpy.ops.export_scene.gltf(filepath=sortie, export_format='GLB', export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_skins=True,
                          export_all_influences=False, export_image_format='AUTO',
                          export_force_sampling=True, export_optimize_animation_size=True,
                          export_def_bones=False, export_yup=True)
print('ecrit', sortie)
