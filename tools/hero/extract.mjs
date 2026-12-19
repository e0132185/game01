// Run in the repository root with Node 24. Load the exact game generator.
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const [, , threeDir, output] = process.argv;
const three = pathToFileURL(resolve(threeDir, 'build/three.module.js')).href;
if ((await import(three)).REVISION !== '187') throw Error('Expected Three.js r187');
const src = await readFile('assets/hero/model/hero.js', 'utf8');
const code = src.replace("from 'three'", 'from ' + JSON.stringify(three));
const {createHeroModel} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const {root, joints} = createHeroModel();
const parts = Object.entries(joints).map(([name, joint]) => {
  const g = joint.children.find(x => x.isMesh).geometry;
  return {
    name, parent: joint.parent === root ? null : joint.parent.name,
    pivot: joint.position.toArray(), rotation: joint.rotation.z,
    vertices: [...g.attributes.position.array], colors: [...g.attributes.color.array],
    faces: [...g.index.array], shapes: (g.morphAttributes.position || []).map(x => [...x.array])
  };
});
await writeFile(output, JSON.stringify({
  sha: createHash('sha256').update(src).digest('hex'), scale: root.scale.x, parts
}), {flag:'wx'});
console.log(parts.length, 'parts', parts.reduce((sum, p) => sum+p.faces.length/3, 0), 'triangles');
