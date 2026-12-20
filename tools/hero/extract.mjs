// Run in the repository root with Node 24. Load the exact game generator.
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const [, , threeDir, output] = process.argv;
const three = pathToFileURL(resolve(threeDir, 'build/three.module.js')).href;
if ((await import(three)).REVISION !== '187') throw Error('Expected Three.js r187');
const src = await readFile('assets/hero/model/hero.js', 'utf8');
const baseFile = resolve('assets/hero/model/hm08.js');
const code = src.replace("'./hm08.js'", JSON.stringify(pathToFileURL(baseFile).href)).replace("from 'three'", 'from ' + JSON.stringify(three));
const {createHeroModel} = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const {root, joints} = createHeroModel();
const parts = Object.entries(joints).map(([name, joint]) => {
  const g = joint.children.find(x => x.isMesh)?.geometry;
  if (!g) return {
    name, parent: joint.parent.name, pivot: joint.position.toArray(), rotation: joint.rotation.z,
    vertices: [], colors: [], faces: [], shapes: []
  };
  return {
    name, parent: joint.parent === root ? null : joint.parent.name,
    pivot: joint.position.toArray(), rotation: joint.rotation.z,
    vertices: [...g.attributes.position.array], colors: [...g.attributes.color.array],
    faces: [...g.index.array], shapes: (g.morphAttributes.position || []).map(x => [...x.array])
  };
});
// Export the skinned panel in bind pose. The game applies its weights.
const panel = root.getObjectByName('torso').geometry;
const vertices = [...panel.attributes.position.array];
const colors = [];
for(let i=0;i<vertices.length;i+=3) {
  const x=Math.abs(vertices[i]), y=vertices[i+1], z=vertices[i+2];
  const edge=z>0 ? Math.min(y-704-1.73*x,26-x) : Math.min(y-795+.24*x,26-x);
  const seam=Math.min(-edge,Math.max(65-x-.46*(y-748),751-y-.42*x));
  colors.push(...(x>79 || (seam<0 && y>710) ? [1,.67,.54] : seam<5 ? [.69,.026,.061] : [.047,.029,.238]));
}
parts.push({name:'torso',parent:null,pivot:[0,0,0],rotation:0,vertices,colors,
            faces:[...panel.index.array],shapes:[]});
const legs = root.getObjectByName('bendingJoints').geometry;
parts.push({name:'bendingJoints',parent:null,pivot:[0,0,0],rotation:0,
  vertices:[...legs.attributes.position.array], colors:[...legs.attributes.color.array],
  faces:[...legs.index.array], shapes:[]});
await writeFile(output, JSON.stringify({
  sha: createHash('sha256').update(src).update(await readFile(baseFile)).digest('hex'), scale: root.scale.x, parts
}), {flag:'wx'});
console.log(parts.length, 'parts', parts.reduce((sum, p) => sum+p.faces.length/3, 0), 'triangles');
