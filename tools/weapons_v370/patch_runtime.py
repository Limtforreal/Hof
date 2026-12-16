"""Applies the v370 weapon, optic and attachment data to the runtime bundle (src/aegis-2.4.6.js).

The bundle embeds the catalog JSON (boot) and the calibration table (weapon-calibration module). Both
round-trip exactly through json, so this script edits them as data instead of string surgery.
Run after the Blender builders: python3 tools/weapons_v370/patch_runtime.py
"""
import json
import os

HERE = os.path.dirname(__file__)
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
BUNDLE = os.path.join(ROOT, 'src', 'aegis-2.4.6.js')

WEAPONS = {
    # Snipers ship with a scope: these rails carry no iron sights, so the optic slot never falls back to none.
    'awp': {'name': 'KESTREL .338', 'ar': 'قناصة KESTREL .338', 'file': 'v370/awp.glb', 'img': 'assets/weapons/v370/awp.png', 'defaultOptic': 'sniper_8x'},
    'm24': {'name': 'WARDEN DMR', 'ar': 'قناصة WARDEN DMR', 'file': 'v370/m24.glb', 'img': 'assets/weapons/v370/m24.png', 'defaultOptic': 'optic_6x'},
}


# The HOF camo set (textures: tools/weapons_v370/build_textures.py). `look` drives the triplanar camo
# shader (weapon-finish370 module); tier and rank order the set for the mastery ladder.
def camo(cid, name, ar, tier, rank, hexc, rim, look, reactive=False, kill=None):
    return {'id': cid, 'name': name, 'ar': ar, 'tier': tier, 'rank': rank,
            'file': 'assets/textures/camos370/' + cid + '.webp', 'thumb': 'assets/ui/camos370/' + cid + '.webp',
            'hex': hexc, 'rim': rim, 'reactive': reactive, 'killWord': kill or name.upper(), 'free': True, 'look': look}


CAMOS = [
    camo('forest_raid', 'Forest Raid', 'غابة الاقتحام', 'standard', 1, '#5b6b3a', [0.45, 0.6, 0.3],
         {'s': 2.2, 'm': [0.04, 0.04], 'r': [0.66, 0.66]}),
    camo('dune_stripe', 'Dune Stripe', 'خطوط الكثبان', 'standard', 2, '#c9a46a', [0.95, 0.72, 0.4],
         {'s': 2.0, 'm': [0.04, 0.04], 'r': [0.64, 0.64]}),
    camo('city_grid', 'City Grid', 'شبكة المدينة', 'standard', 3, '#8b9399', [0.7, 0.76, 0.8],
         {'s': 2.4, 'm': [0.05, 0.05], 'r': [0.6, 0.6]}),
    camo('ice_splinter', 'Ice Splinter', 'شظايا الجليد', 'standard', 4, '#c9d6e0', [0.75, 0.88, 1.0],
         {'s': 2.1, 'm': [0.04, 0.04], 'r': [0.58, 0.58]}),
    camo('contour', 'Contour', 'خطوط الكنتور', 'standard', 5, '#9a8a62', [0.85, 0.72, 0.45],
         {'s': 2.3, 'm': [0.05, 0.7], 'r': [0.62, 0.38]}),
    camo('carbon_weave', 'Carbon Weave', 'نسيج الكربون', 'elite', 6, '#4b5563', [0.55, 0.62, 0.72],
         {'s': 5.4, 'm': [0.0, 0.0], 'r': [0.2, 0.27], 'k': 1.35}),
    camo('noir_marble', 'Noir Marble', 'رخام أسود', 'elite', 7, '#d9a94a', [1.0, 0.8, 0.35],
         {'s': 1.6, 'm': [0.0, 1.0], 'r': [0.09, 0.22], 'sp': -0.35}),
    camo('lapis', 'Lapis Royal', 'لازورد ملكي', 'elite', 8, '#2c4cbb', [0.35, 0.5, 1.0],
         {'s': 2.0, 'm': [0.04, 1.0], 'r': [0.16, 0.24], 'sp': -1.0, 'k': 1.12}),
    camo('magma_core', 'Magma Core', 'قلب الحمم', 'elite', 9, '#ff6a1a', [1.0, 0.38, 0.08],
         {'s': 1.9, 'm': [0.08, 0.0], 'r': [0.72, 0.42], 'g': [3.4, 1.05, 0.2], 'gf': 0.5, 'fs': 3.0, 'fz': 24},
         reactive=True, kill='MAGMA KILL'),
    camo('circuit', 'Circuit', 'دوائر كهربائية', 'elite', 10, '#38d6e8', [0.2, 0.9, 1.0],
         {'s': 2.2, 'm': [0.2, 0.65], 'r': [0.46, 0.3], 'g': [0.25, 2.2, 2.7], 'gf': 0.22, 'fs': 4.2, 'fz': 30},
         reactive=True, kill='OVERCLOCK'),
    camo('oil_slick', 'Oil Slick', 'بقعة زيت', 'elite', 11, '#a855f7', [0.75, 0.4, 1.0],
         {'s': 1.5, 'm': [0.86, 0.86], 'r': [0.2, 0.2], 'ir': 0.55, 'sp': 0.12}),
    camo('cryo', 'Cryo', 'تجمّد', 'elite', 12, '#9fd2f5', [0.4, 0.82, 1.0],
         {'s': 2.0, 'm': [0.12, 0.3], 'r': [0.34, 0.16], 'g': [0.12, 0.3, 0.45], 'gf': 0.55, 'fs': 1.2, 'fz': 10, 'sp': -0.7},
         reactive=True, kill='FROZEN'),
    camo('gilded', 'Gilded', 'المُذهّب', 'mastery', 13, '#e0b04c', [1.0, 0.8, 0.32],
         {'s': 2.4, 'm': [1.0, 1.0], 'r': [0.16, 0.52], 'sp': 0.35, 'bp': 0.0004, 'k': 1.04}, kill='GILDED'),
    camo('onyx_inlay', 'Onyx Inlay', 'أونيكس مُطعّم', 'mastery', 14, '#e0b458', [1.0, 0.78, 0.36],
         {'s': 2.0, 'm': [0.0, 1.0], 'r': [0.06, 0.16], 'sp': -0.45, 'bp': 0.00025, 'g': [0.5, 0.36, 0.12], 'gf': 0.7, 'fs': 1.5, 'fz': 12},
         kill='ONYX'),
    camo('aurora', 'Aurora', 'الشفق', 'mastery', 15, '#7dd3fc', [0.55, 0.85, 1.0],
         {'s': 1.8, 'm': [0.75, 0.9], 'r': [0.12, 0.08], 'ir': 0.7, 'sp': 1.0, 'g': [0.18, 0.26, 0.34], 'gf': 0.5, 'fs': 1.0, 'fz': 8},
         reactive=True, kill='AURORA'),
    camo('nexus', 'Nexus', 'نيكسوس', 'mastery', 16, '#38c9d8', [0.3, 0.85, 1.0],
         {'s': 1.4, 'm': [0.25, 0.25], 'r': [0.24, 0.2], 'g': [0.5, 1.6, 2.0], 'gf': 0.15, 'fs': 2.0, 'fz': 18, 'dp': 0.012, 'sp': 0.2},
         reactive=True, kill='NEXUS'),
    # Player-supplied pattern (seamless crop of the submitted image); fl makes the liquid swirl live.
    camo('liquid_prism', 'Liquid Prism', 'منشور سائل', 'mastery', 17, '#8b5cf6', [0.55, 0.45, 1.0],
         {'s': 1.6, 'm': [0.1, 0.6], 'r': [0.3, 0.16], 'sp': 0.2, 'g': [0.22, 0.16, 0.4], 'gf': 0.35, 'fs': 1.4, 'fz': 10, 'k': 1.12, 'fl': 0.07},
         reactive=True, kill='LIQUID PRISM'),
]

# Saved loadouts keep a matching finish when an old camo id is no longer offered.
CAMO_MIGRATE = {
    'woodland_classic': 'forest_raid', 'bengal_tiger': 'dune_stripe', 'urban_digital': 'city_grid',
    'arctic_frost': 'cryo', 'frost_dragon': 'cryo', 'obsidian_marble': 'noir_marble',
    'molten_magma': 'magma_core', 'inferno_dragon': 'magma_core', 'crimson_dragon': 'magma_core',
    'toxic_acid': 'circuit', 'emerald_115': 'circuit', 'atomic_oil': 'oil_slick', 'royal_gold': 'gilded',
    'obsidian_gold': 'onyx_inlay', 'damascus_wave': 'aurora', 'cosmic_nebula': 'nexus',
}

LOADOUT_OLD_CAMOS = ("function camos(c,w){return [{id:'original',name:'Original finish'},...c.SKINS.filter(s=>!s.exclusiveTo||s.exclusiveTo===w.id),...['crimson_dragon','frost_dragon'].map(id=>({id,name:id.replaceAll('_',' '),file:'assets/camos/'+id+'.jpg',reactive:true,sp:[.035,.019],rim:id==='crimson_dragon'?[1,.25,.15]:[.2,.7,1]}))];}")
LOADOUT_NEW_CAMOS = ("const CAMO_MIGRATE=" + json.dumps(CAMO_MIGRATE, separators=(',', ':')) + ";\n"
                     "function camos(c,w){return [{id:'original',name:'Original finish'},...c.SKINS.filter(s=>!s.exclusiveTo||s.exclusiveTo===w.id)];}")
LOADOUT_OLD_AVAIL = "return a.filter(v=>{if(v.id===EMPTY[slot])return true;"
LOADOUT_NEW_AVAIL = "return a.filter(v=>{if(v.id===EMPTY[slot])return !(slot==='optic'&&w.defaultOptic);"
LOADOUT_OLD_PICK = "const value=available(c,w,slot).some(a=>a.id===input[slot])?input[slot]:EMPTY[slot];"
LOADOUT_NEW_PICK = "const value=available(c,w,slot).some(a=>a.id===input[slot])?input[slot]:slot==='optic'&&w.defaultOptic||EMPTY[slot];"
LOADOUT_OLD_NORM = "out.camo=camos(c,w).some(a=>a.id===input.camo)?input.camo:'original';return out;}"
LOADOUT_NEW_NORM = ("const list=camos(c,w),camo=list.some(a=>a.id===input.camo)?input.camo:CAMO_MIGRATE[input.camo];"
                    "out.camo=list.some(a=>a.id===camo)?camo:'original';return out;}")


def edit_json(src, marker, fn):
    i = src.index(marker) + len(marker)
    obj, end = json.JSONDecoder().raw_decode(src, i)
    fn(obj)
    return src[:i] + json.dumps(obj, separators=(',', ':'), ensure_ascii=False) + src[end:]


def patch_loadout(text, legacy=False):
    if LOADOUT_OLD_AVAIL in text:
        assert text.count(LOADOUT_OLD_AVAIL) == 1 and text.count(LOADOUT_OLD_PICK) == 1
        text = text.replace(LOADOUT_OLD_AVAIL, LOADOUT_NEW_AVAIL).replace(LOADOUT_OLD_PICK, LOADOUT_NEW_PICK)
    if 'CAMO_MIGRATE' not in text:
        assert text.count(LOADOUT_OLD_CAMOS) == 1 and text.count(LOADOUT_OLD_NORM) == 1
        text = text.replace(LOADOUT_OLD_CAMOS, LOADOUT_NEW_CAMOS.replace('\\n', '\n')).replace(LOADOUT_OLD_NORM, LOADOUT_NEW_NORM)
    if legacy and 'export function camos' not in text:
        # The standalone copy is an ES module: its tests import camos().
        text = text.replace('function camos', 'export function camos', 1)
    return text


def main():
    src = open(BUNDLE, encoding='utf-8').read()
    sockets = json.load(open(os.path.join(HERE, 'sockets_weapons.json')))

    def catalog(c):
        for w in c['WEAPONS']:
            if w['id'] in WEAPONS:
                w.update(WEAPONS[w['id']])
        for wid in WEAPONS:
            c['WEAPON_GLB_FIT'][wid] = {'pos': [0, 0, 0], 'scale': 1}
            c['WEAPON_SOCKETS'][wid] = {k: v for k, v in sockets[wid].items() if k != 'bounds'}
        exclusive = [x for x in c['SKINS'] if x.get('exclusiveTo')]
        c['SKINS'] = CAMOS + exclusive

    def calibration(c):
        for wid in WEAPONS:
            c[wid] = sockets[wid]

    # Sight geometry of the v370 optics (build_optics.py): axis height, rear lens plane, clear aperture.
    optics = json.load(open(os.path.join(HERE, 'optics.json')))

    def optic_geometry(g):
        for key, v in optics.items():
            if 'centerY' in v:  # sights only; the riser mounts carry no sight line
                g[key] = {k: v[k] for k in ('centerY', 'rearZ', 'clearHeight')}

    src = edit_json(src, 'catalog=', catalog)
    src = edit_json(src, 'const CALIBRATION=', calibration)
    src = edit_json(src, 'const OPTIC_GEOMETRY=', optic_geometry)
    src = patch_loadout(src)
    open(BUNDLE, 'w', encoding='utf-8').write(src)
    # The standalone copies: src/catalog.json (lobby name lookup, tests) and src/loadout.js (tests).
    path = os.path.join(ROOT, 'src', 'catalog.json')
    data = json.load(open(path, encoding='utf-8'))
    catalog(data)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)  # the file's own layout
    # The hub's finish collection (names, thumbnails, tier badges).
    path = os.path.join(ROOT, 'src', 'hof-hub-1.5.7.js')
    text = open(path, encoding='utf-8').read()
    finishes = {x['id']: {'name': x['name'], 'reactive': x['reactive'], 'thumb': x['thumb'], 'tier': x['tier'], 'rank': x['rank']} for x in CAMOS}
    finishes['godzilla_blue'] = {'name': 'Godzilla Atomic', 'reactive': True, 'thumb': 'assets/ui/hof154/godzilla_blue.webp', 'tier': 'exclusive'}
    finishes['original'] = {'name': 'Original finish', 'reactive': False, 'thumb': None}
    text = edit_json(text, 'const HOF154_FINISHES=', lambda obj: (obj.clear(), obj.update(finishes)))
    open(path, 'w', encoding='utf-8').write(text)
    path = os.path.join(ROOT, 'src', 'weapon-calibration.js')
    text = open(path, encoding='utf-8').read()
    open(path, 'w', encoding='utf-8').write(edit_json(text, 'OPTIC_GEOMETRY=', optic_geometry))
    path = os.path.join(ROOT, 'src', 'loadout.js')
    text = open(path, encoding='utf-8').read()
    text = patch_loadout(text.replace('export function camos', 'function camos'), legacy=True)
    open(path, 'w', encoding='utf-8').write(text)
    print('patched', ', '.join(WEAPONS))


if __name__ == '__main__':
    main()
