"""Shrink a VRoid VRM 0.x avatar for the web (used once to make public/models/hero.vrm).

usage: python3 scripts/build-hero.py HairSample_Male.vrm public/models/hero.vrm

- textures: WebP, downsized; body/hair/face normal maps and the thumbnail become 8x8 stubs
- hair: ~170 primitives sharing one vertex buffer become one draw call
- morph targets: only the expressions the app uses, without morph normals
"""
import io, json, struct, sys
from PIL import Image

src, out = sys.argv[1:3]
b = open(src, 'rb').read()
n = struct.unpack('<I', b[12:16])[0]
j = json.loads(b[20:20 + n]); blob = b[20 + n + 8:]
KEEP = {'blink', 'blink_l', 'blink_r', 'joy', 'fun', 'angry', 'sorrow', 'neutral'}
SIZE = {'Body_00': 1024, 'Tops': 1024, 'Bottoms': 512, 'Shoes': 256, 'Face_00': 1024, 'EyeIris': 1024, 'EyeWhite': 256, 'EyeHighlight': 512, 'Matcap': 128, 'Hair': 512}
CT = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

views, data = [], bytearray()
def add(d, target=None):
    while len(data) % 4: data.append(0)
    v = {'buffer': 0, 'byteOffset': len(data), 'byteLength': len(d)}
    if target: v['target'] = target
    data.extend(d); views.append(v); return len(views) - 1

def raw(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    size = CT[a['componentType']][1] * NC[a['type']]; stride = v.get('byteStride', size)
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    if stride == size: return blob[o:o + size * a['count']]
    return b''.join(blob[o + k * stride:o + k * stride + size] for k in range(a['count']))

accs, memo = [], {}
def acc(i, target=None):
    if i not in memo:
        a = {k: v for k, v in j['accessors'][i].items() if k not in ('bufferView', 'byteOffset', 'sparse')}
        assert 'sparse' not in j['accessors'][i]
        a['bufferView'] = add(raw(i), target); accs.append(a); memo[i] = len(accs) - 1
    return memo[i]
def indices(i):
    a = j['accessors'][i]; return struct.unpack(f"<{a['count']}{CT[a['componentType']][0]}", raw(i))

# expressions
groups = [g for g in j['extensions']['VRM']['blendShapeMaster']['blendShapeGroups'] if g['presetName'] in KEEP]
used = {}
for g in groups:
    for x in g['binds']: used.setdefault(x['mesh'], []).append(x['index'])
for m in used: used[m] = sorted(set(used[m]))
for g in groups:
    for x in g['binds']: x['index'] = used[x['mesh']].index(x['index'])
j['extensions']['VRM']['blendShapeMaster']['blendShapeGroups'] = groups

for mi, m in enumerate(j['meshes']):
    merged = []
    for p in m['primitives']:
        q = merged[-1] if merged else None
        if q and q['material'] == p['material'] and q['attributes'] == p['attributes']: q['_i'] += indices(p['indices'])
        else: merged.append({**p, '_i': indices(p['indices'])})
    for p in merged:
        idx = p.pop('_i'); fmt, ct = ('H', 5123) if max(idx) < 65535 else ('I', 5125)
        accs.append({'bufferView': add(struct.pack(f'<{len(idx)}{fmt}', *idx), 34963), 'componentType': ct, 'count': len(idx), 'type': 'SCALAR'})
        p['indices'] = len(accs) - 1
        p['attributes'] = {k: acc(v, 34962) for k, v in p['attributes'].items()}
        if p.get('targets'): p['targets'] = [{'POSITION': acc(p['targets'][k]['POSITION'], 34962)} for k in used.get(mi, [])]
        names = p.get('extras', {}).get('targetNames')
        if names: p['extras']['targetNames'] = [names[k] for k in used.get(mi, [])]
        if not p.get('targets'): p.pop('targets', None)
    m['primitives'] = merged
    if 'weights' in m: m['weights'] = [0] * len(used.get(mi, []))
    if m.get('extras', {}).get('targetNames'): m['extras']['targetNames'] = [m['extras']['targetNames'][k] for k in used.get(mi, [])]
for s in j['skins']:
    if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = acc(s['inverseBindMatrices'])

old = j['bufferViews']
for im in j['images']:
    v = old[im['bufferView']]; o = v.get('byteOffset', 0); name = im.get('name', '')
    t = Image.open(io.BytesIO(blob[o:o + v['byteLength']])).convert('RGBA')
    if name.endswith('_nml'): t = Image.new('RGBA', (8, 8), (128, 128, 255, 255))
    elif name == 'Thumbnail': t = Image.new('RGBA', (8, 8))
    else:
        cap = next((s for k, s in SIZE.items() if k in name), 512)
        if max(t.size) > cap: t.thumbnail((cap, cap), Image.LANCZOS)
    o = io.BytesIO(); t.save(o, 'WEBP', quality=88, method=6, exact=True, lossless=max(t.size) <= 8)
    im['bufferView'] = add(o.getvalue()); im['mimeType'] = 'image/webp'

j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(data)}]
while len(data) % 4: data.append(0)
js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode()
js += b' ' * (-len(js) % 4)
with open(out, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(data)))
    f.write(struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(data), b'BIN\0') + data)
print(out, (28 + len(js) + len(data)) // 1024, 'KB', 'json', len(js) // 1024)
