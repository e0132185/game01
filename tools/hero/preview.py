"""Prepare an isolated, static game copy with Blender Sculpt offsets."""
import hashlib
import json
import math
from pathlib import Path
import shutil
import sys

patch = json.loads(Path(sys.argv[1]).read_text())
output = Path(sys.argv[2]).resolve()
hero = Path('assets/hero/model/hero.js')
src = hero.read_bytes()
if hashlib.sha256(src + hero.with_name("hm08.js").read_bytes()).hexdigest() != patch['sha']:
    raise ValueError('Model changed. Re-extract before editing.')
if output.exists() or any(output.is_relative_to(Path(d).resolve()) for d in ('assets','src','data')):
    raise ValueError('Use a new directory outside game assets')
edits = patch['edits']
for name, rows in edits.items():
    if not name.isalpha() or not name.isascii():
        raise ValueError(name)
    for i, x, y, z in rows:
        if type(i) is not int or i < 0 or not all(math.isfinite(v) for v in [x,y,z]):
            raise ValueError(name)
anchor = ' return {root,joints,express,followLegs,dispose(){'
if src.count(anchor.encode()) != 1:
    raise ValueError('Model entry point changed')
apply = '''
 for (const [name, edits] of Object.entries(EDITS)) {
   const geometry = name === 'torso' ? torso.geometry : name === 'bendingJoints' ? limbs.geometry : joints[name].children.find(o => o.isMesh).geometry;
   const a = geometry.attributes.position;
   for (const [i,x,y,z] of edits) {
     if (i >= a.count) throw Error('Vertex outside mesh: '+name);
     a.setXYZ(i,a.getX(i)+x,a.getY(i)+y,a.getZ(i)+z);
   }
   a.needsUpdate = true;
   geometry.computeVertexNormals();
   geometry.computeBoundingSphere();
 }
'''.replace('EDITS', json.dumps(edits, allow_nan=False))
output.mkdir(parents=True)
for d in ('assets','src','data'):
    shutil.copytree(d, output / d)
for f in ('index.html', 'build-info.json'):
    shutil.copy(f, output)
(output / hero).write_text(src.decode().replace(anchor, apply + anchor))
