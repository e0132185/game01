// node tests/hero-rig.mjs /path/to/three@0.187.0
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

const three = pathToFileURL(resolve(process.argv[2], 'build/three.module.js')).href;
const T = await import(three);
assert.equal(T.REVISION, '187');
const file = new URL('../assets/hero/model/hero.js', import.meta.url);
const source = (await readFile(file, 'utf8')).replace("'three'", JSON.stringify(three))
  .replace("'./hm08.js'", JSON.stringify(new URL('./hm08.js', file)));
const {createHeroModel} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const hero = createHeroModel(), J = hero.joints;
// Count the complete playable model, including both swords and the sleeve.
let triangles = 0;
hero.root.traverse(o => {
  if (!o.isMesh) return;
  const { index, attributes: { position } } = o.geometry;
  const count = index ? index.count : position.count;
  assert.equal(count % 3, 0);
  if (index) for (const id of index.array) assert.ok(id < position.count, o.name);
  assert.ok(position.array.every(Number.isFinite));
  triangles += count / 3;
});
for (const part of ['swordR','swordL','sleeveL']) assert.ok(J[part].children.some(o => o.isMesh), part);
assert.ok(triangles > 0 && triangles <= 30000, triangles + ' triangles');
console.log('hero triangles', triangles);
const face = J.head.children.find(o=>o.isMesh);
// The head also contains shoulder-length locks. Measure the underlying skin.
hero.root.updateMatrixWorld(true);
const {position,finishKind} = face.geometry.attributes;
const skull = new T.Box3();
for(let i=0;i<position.count;i++) {
  if(finishKind.getX(i)===-1)
    skull.expandByPoint(new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(face.matrixWorld));
}
const height = skull.max.y-skull.min.y;
const stature = skull.max.y-new T.Box3().setFromObject(J.ankleR,true).min.y;
assert.ok(stature / height > 6.5);
assert.ok(stature / height < 8.5);
for (const name of ['torso','bendingJoints']) {
  const mesh = hero.root.getObjectByName(name);
  assert.ok(mesh.isSkinnedMesh);
  const {skinWeight:w,skinIndex:id} = mesh.geometry.attributes;
  const blended = new Set();
  for(let i=0;i<w.count;i++){
    const weights = new T.Vector4().fromBufferAttribute(w,i).toArray();
    assert.ok(Math.abs(weights.reduce((x,y)=>x+y)-1)<1e-6);
    weights.forEach((weight,k)=>{
      assert.ok(weight>=0);
      if(weight>0 && weight<1) blended.add(mesh.skeleton.bones[id.getComponent(i,k)].name);
    });
  }
  for(const bone of mesh.skeleton.bones) assert.ok(blended.has(bone.name),bone.name);
}
for(const angle of [0,.5,1,1.5,2]){
  J.foreArmR.rotation.x=-angle;
  J.shinL.rotation.x=angle;
  J.thighL.rotation.x=-angle/2;
  hero.followLegs();
  hero.express(angle,{swing:angle});
  hero.root.updateMatrixWorld(true);
  hero.root.traverse(o=>{
    if(!o.isMesh)return;
    const bounds = new T.Box3().setFromObject(o,true);
    assert.ok(Number.isFinite(bounds.min.x+bounds.max.y+bounds.max.z));
  });
}
console.log('r187 rig OK',stature / height);
hero.dispose();
