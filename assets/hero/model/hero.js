// Three.js r187. Coordinates in design units (500 per world unit), +Z forward.
// One indexed mesh per moving part. Pivots use the same design-space origin.
import * as T from 'three';
import base from './hm08.js';

const blue=0x413674, dark=0x201d43, red=0xc93444, wine=0x8a1738, gold=0xeeb869;
const skin=0xffd4bf, hair=0xe0dbea, rose=0xcd939e, ink=0x342433;
const V=T.Vector3;

export function createHeroModel(){
 const root=new T.Group(), joints={}, material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 // Keep r187 lighting, fog and morph targets. Per-vertex finish avoids extra draws.
 material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec4 finishKind; varying vec4 vFinish;\n'+
     shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finishKind;');
   shader.fragmentShader='varying vec4 vFinish;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
     vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
     float edge=1.-clamp(dot(normal,eye),0.,1.);
     float facing=dot(normal,vec3(-.48,.64,.60));
     float lightBand=smoothstep(.08,.20,facing);
     vec3 base=diffuseColor.rgb;
     outgoingLight=mix(outgoingLight,base,.30)*mix(vec3(.74,.68,.84),vec3(1.12),lightBand);
     outgoingLight+=edge*edge*(.04+.14*lightBand)*base;
     float gleam=dot(reflect(-eye,normal),vec3(-.48,.64,.60));
     outgoingLight+=max(0.,vFinish.x)*(.85*smoothstep(.77,.92,gleam)+.35*edge)*mix(base,vec3(1.),.45);
     float silk=1.-smoothstep(.035,.14,abs(normal.y-.38));
     outgoingLight+=vFinish.y*silk*.14*base;
     // Hair: model-space highlights break into thin streaks along each lock.
     if(vFinish.y>.5) {
       float u=vFinish.z;
       float h=-vFinish.w;
       float line=sin(42.*u+sin(13.*u)*2.)*(1.-smoothstep(.012,.05,fwidth(u)));
       float phase=h+2.*line+6.*sin(9.*u);
       float shine=1.-smoothstep(2.,10.,abs(phase-910.));
       vec3 low=vec3(.42,.30,.53), high=vec3(1.18,1.04,1.16);
       float key=smoothstep(-.38,.48,facing);
       float soft=clamp(.36*key+.28*lightBand+.36*smoothstep(817.,945.,h),0.,1.);
       outgoingLight=base*mix(low,high,soft)*(.97+.03*line)
                    +vec3(.26,.23,.25)*shine*(.32+.68*key)+.09*silk;
       outgoingLight*=1.-.38*smoothstep(.72,.99,edge);
     }
     // Preserve iris values and painted skin in both shadow and direct sunlight.
     if(vFinish.x<-.5) {
       float jaw=smoothstep(799.,838.,-vFinish.w);
       float shade=smoothstep(-.15,.21,facing);
       outgoingLight=base*mix(vec3(.84,.60,.66),vec3(1.04,1.,1.),jaw)
         *mix(vec3(.91,.74,.82),vec3(1.),shade);
     }
     // Staggered seigaiha arcs. Fade the weave below a pixel at play distance.
     if(vFinish.w>0.) {
       vec2 uv=vFinish.zw/vec2(38.,34.);
       float aa=max(fwidth(uv.x),fwidth(uv.y));
       float row=floor(uv.y);
       float dx=fract(uv.x+row*.5)-.5;
       float dy=fract(uv.y);
       float ring=length(vec2(dx,dy*.55));
       float band=abs(fract(ring*7.)-.5);
       float arcs=(1.-smoothstep(.058,.12+aa*2.,band))*(1.-smoothstep(.52,.61,ring));
       float mask=(1.-smoothstep(.04,.20,aa))*smoothstep(272.,340.,vFinish.w)
                  *(1.-smoothstep(410.,520.,vFinish.w));
       outgoingLight+=vec3(.018,.012,.027)*arcs*mask;
     }
     // Ink at grazing angles and a narrow reflected light on the inner edge.
     float rim=smoothstep(.62,.87,edge);
     outgoingLight+=vec3(.065,.048,.085)*rim*(.4+lightBand);
     outgoingLight=mix(outgoingLight,base*.19+vec3(.017,.009,.026),smoothstep(.86,.99,edge)*.86);
     if(vFinish.x< -1.5) outgoingLight=base;
     #include <opaque_fragment>`);
 };
 root.scale.setScalar(.002);
 function part(name,x=0,y=0,z=0,parent=root){
   const g=new T.Group(), pos=[], finishes=[], colors=[], indices=[];
   g.name=name;
   g.position.set(x,y,z);
   if(parent!==root) g.position.sub(parent.userData.pivot);
   g.userData.pivot=new V(x,y,z);
   parent.add(g);
   joints[name]=g;
   let faceMode=0;
   function add(geo,color,rgb){
     const attr=geo.attributes.position, base=pos.length/3, c=new T.Color(color);
     const metal=color===gold||name.startsWith('sword')&&color!==ink;
     const sheen=color===hair||color===rose||color===0xd6bacd;
     for(let i=0;i<attr.count;i++){
       // Pattern coordinates in the rest pose: animation must not slide the print.
       const silk=(name.startsWith('sleeve') || name==='wrap') && color===blue;
       if(sheen) finishes.push(0,1,geo.attributes.uv?.getX(i)??0,-attr.getY(i));
       else if(faceMode) finishes.push(-faceMode,0,0,-attr.getY(i));
       else finishes.push(+metal,0,silk?Math.abs(attr.getX(i)):0,silk?attr.getY(i)-(name==='wrap'?145:0):0);
       pos.push(attr.getX(i)-x,attr.getY(i)-y,attr.getZ(i)-z);
       if(rgb) colors.push(rgb[i*3],rgb[i*3+1],rgb[i*3+2]);
       else {
         const h=attr.getY(i);
         const shade=sheen ? .61+.39*T.MathUtils.smoothstep(h,810,960)
           : color===blue || color===wine ? .72+.24*Math.cos((h-535)*.039) : 1;
         colors.push(c.r*shade,c.g*shade,c.b*shade);
       }
     }
     const idx=geo.index;
     for(let i=0;i<(idx?idx.count:attr.count);i++) indices.push(base+(idx?idx.getX(i):i));
     geo.dispose();
   }
   function ball(c,a,b,d,w,h,t,angle=0){
     add(new T.SphereGeometry(1,w<15?6:10,w<15?4:6).scale(w,h,t).rotateZ(angle).translate(a,b,d),c);
   }
   function line(c,r,...points){
     add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),points.length-1,r,4,false),c);
   }
   // Rings: height, center x/z, half width/depth, optional hem tilt and front point.
   function loft(c,rows,n=14){
     const vs=[],tri=[];
     rows.forEach(([h,a,d,w,t,slope=0,tip=0],j)=>{
       for(let i=0;i<n;i++){
         const u=Math.sin(i*2*Math.PI/n), v=Math.cos(i*2*Math.PI/n);
         vs.push(a+w*u,h+slope*u-tip*Math.abs(v)**4,d+t*v);
         if(j){
           const k=j*n+i,l=j*n+(i+1)%n;
           tri.push(k-n,l-n,k,k,l-n,l);
         }
       }
     });
     for(let i=1,b=(rows.length-1)*n;i<n-1;i++) tri.push(0,i+1,i,b,b+i,b+i+1);
     add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vs,3)).setIndex(tri),c);
   }
   function finish(){
     const geo=new T.BufferGeometry();
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
     geo.setAttribute('finishKind',new T.Float32BufferAttribute(finishes,4));
     geo.setIndex(indices);
     geo.computeVertexNormals();
     g.add(new T.Mesh(geo,material));
   }
   return {paint(mode){faceMode=mode;},g,loft,ball,line,finish,add,count:()=>pos.length/3};
 }
 const body=part('body',0,590), {loft,ball,line}=body;
 // Pleated crimson obi with a sunburst clasp. The knot sits above the tails.
 loft(wine,[[590,0,0,78,64],[624,0,0,65,53],[653,0,0,65,55],[664,0,0,68,58]]);
 for(const h of [607,643,660]){
   const r=h===607?74:67;
   loft(red,[[h,0,0,r,57,4],[h+5,0,0,r,57,4]]);
 }
 loft(ink,[[623,0,0,70,60],[634,0,0,69,60]]);
 loft(gold,[[627,0,0,71,61],[630,0,0,71,61]]);
 for(let j=0;j<14;j++){
   const a=j*Math.PI/7;
   ball(gold,13*Math.sin(a),629+13*Math.cos(a),61,2,7,2,-a);
 }
 ball(gold,0,629,63,11,11,5);
 for(const s of [-1,1]){
   loft(red,[[594,s*38,-69,13,6],[616,s*35,-74,25,14],[641,s*37,-67,19,9,s*7]]);
   line(wine,3,[0,615,-81],[s*25,618,-88],[s*49,631,-79]);
 }
 ball(wine,0,616,-83,16,17,11);
 // Anchor the wrap to the pelvis, so a torso twist cannot pull it through a leg.
 const wrap=part('wrap',0,590);
 wrap.loft(dark,[[500,0,0,92,65,0,28],[549,0,0,80,63],[610,0,0,63,52]],20);
 // Each overlapping panel runs from the front diagonal around the hip to the back.
 for(const side of [-1,1]){
   const pts=[], colors=[], indices=[], borders=[[],[],[],[]];
   const cols=30;
   for(let j=0;j<=9;j++){
     const t=j/9;
     for(let i=0;i<=cols;i++){
       const u=i/cols;
       const a=T.MathUtils.lerp(-1.08+1.24*t,3.62-.49*t,u);
       const high=Math.abs(Math.sin(a));
       const point=Math.min(1,Math.abs(high-.40)*1.9);
       const edge=434+67*point+side*5;
       const y=T.MathUtils.lerp(609,edge,t);
       const fall=(609-y)/165;
       const fold=(3*Math.sin(12*a+t)+2*Math.sin(20*a))*fall;
       const x=side*(69+31*Math.sin(fall*1.9)+fold)*Math.sin(a);
       const front=Math.cos(a)>0;
       const ease=front?6:0;
       const z=(57+(32+ease)*fall+fold)*Math.cos(a)+(side<0?5:0);
       pts.push(x,y,z);
       const c=new T.Color(blue).multiplyScalar(.65+.18*Math.cos(9*a+t)+.28*t);
       colors.push(c.r,c.g,c.b);
       if(i===0||i===cols)borders[i===0?0:1].push([x,y,z]);
       if(j===9||j===8)borders[j===9?2:3].push([x,y,z]);
       const k=j*(cols+1)+i;
       if(i&&j) indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
     }
   }
   wrap.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3))
     .setIndex(indices),blue,colors);
   borders.forEach((edge,i)=>wrap.line(i===3?gold:red,i===3?1.3:3,...edge));
 }
 wrap.finish();
 // Two leg-driven shapes lift the corresponding front hem without changing the obi.
 const panel=wrap.g.children[0], cloth=panel.geometry;
 const coords=cloth.attributes.position;
 cloth.morphTargetsRelative=true;
 cloth.morphAttributes.position=[-1,1].map(sign=>{
   const shape=new T.BufferAttribute(new Float32Array(coords.count*3),3);
   for(let i=0;i<coords.count;i++){
     const x=coords.getX(i), y=coords.getY(i), z=coords.getZ(i);
     const reach=T.MathUtils.smoothstep(-y,28,154);
     const side=T.MathUtils.smoothstep(sign*x,-40,24);
     const weight=reach*side*T.MathUtils.smoothstep(z,-4,63);
     shape.setXYZ(i,sign*6*weight,42*weight,70*weight);
   }
   return shape;
 });
 panel.updateMorphTargets();
 function followLegs(){
   panel.morphTargetInfluences[0]=T.MathUtils.smoothstep(-joints.thighR.rotation.x,.03,1.16);
   panel.morphTargetInfluences[1]=T.MathUtils.smoothstep(-joints.thighL.rotation.x,.03,1.16);
 }
 body.finish();
 const head=part('head',0,808,0,body.g);
 // The lids and linework use the same profile as the underlying cheek.
 const profile=[[798,2,50,6],[801,11,43,18],[808,24,31,34],[820,41,19,51],
   [834,55,12,61],[845,63,8,66],[856,67,6,68],[872,69,4,69],
   [897,70,1,68],[920,62,0,58],[943,39,0,36],[951,1,0,1]];
 const sculpt=new T.CatmullRomCurve3(profile.map(([y,w,z,d])=>new V(w,z,d)));
 function section(y){
   const j=Math.max(0,profile.findLastIndex(row=>row[0]<=y));
   const f=j===profile.length-1?0:(y-profile[j][0])/(profile[j+1][0]-profile[j][0]);
   return sculpt.getPoint((j+f)/(profile.length-1));
 }
 // Face and expression ribbons share a surface, including the recessed eye sockets.
 function mound(x,y,cx,cy,rx,ry){
   return Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2));
 }
 function skinDepth(x,y){
   const {x:w,y:z,z:d}=section(y), u=Math.abs(x);
   const arc=Math.sqrt(Math.max(0,1-(x/w)**2));
   const orbit=-3.6*mound(u,y,25,852,17,9)+1.4*mound(u,y,24,866,22,7);
   const cheek=2.6*mound(u,y,36,840,15,8)-2.5*mound(u,y,34,823,13,11);
   const nose=3.6*mound(u,y,0,847,6,15)+4.8*mound(u,y,0,838,5.5,5);
   const lips=2.3*mound(u,y,0,824,13,6)-1.1*mound(u,y,0,816,10,3);
   return z+d*arc+arc*arc*(orbit+cheek+nose+lips);
 }
 head.paint(1);
 {
   const pts=[],tri=[],rgb=[];
   for(let j=0;j<=46;j++){
     const y=798+j*153/46, {x:w,y:z,z:d}=section(y);
     for(let k=0;k<48;k++){
       // Concentrate the existing rings around the nose and mouth.
       const phi=k*Math.PI/24, a=phi-.53*Math.sin(phi);
       const x=w*Math.sin(a),front=Math.cos(a)>0;
       pts.push(x,y,front?skinDepth(x,y):z+d*Math.cos(a));
       const shadow=front?T.MathUtils.smoothstep(y,862,895):1;
       const c=new T.Color(0xffdaca).lerp(new T.Color(0xe9a1a0),shadow*.62);
       if(front){
         const u=Math.abs(x);
         const shade=.18*mound(u,y,24,857,20,10)+.09*mound(u,y,2,834,5,3)
                    +.11*mound(u,y,0,818,9,3)+.09*mound(u,y,42,824,14,12);
         c.lerp(new T.Color(0x9a4c59),shade);
       }
       rgb.push(c.r,c.g,c.b);
       const b=j*48+k,n=j*48+(k+1)%48;
       if(j)tri.push(b-48,n-48,b,b,n-48,n);
     }
   }
   head.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)).setIndex(tri),skin,rgb);
 }
 head.paint(0);
 head.g.position.y+=11;
 head.ball(rose,0,878,-25,72,65,70);
 head.ball(hair,0,888,-20,75,80,73);
 // Swept sections gather at the high tie. Dark underlayers show between ridges.
 for(let i=-5;i<=5;i++){
   const u=i/5, a=Math.abs(u);
   const spine=new T.CatmullRomCurve3([
     new V(44*u,806+26*a,-32),new V(64*u,836+12*a,-72+44*a*a),
     new V(73*u,883,-96+51*a*a),new V(56*u+5,930,-84+38*a*a),
     new V(19*u+22,961,-47)
   ]);
   const rings=[];
   for(let j=0;j<=9;j++){
     const t=j/9, v=spine.getPoint(t), w=2+14*Math.sin(Math.PI*t)**.65;
     rings.push([v.y,v.x,v.z,w,w*.62]);
   }
   head.loft(i%3===0?0xd6bacd:hair,rings,6);
 }
 for(const s of [-1,1]){
   head.loft(hair,[[786,s*58,-23,1,1],[840,s*67,-24,10,14],[884,s*73,-12,10,21],[933,s*51,-8,14,21]]);
 }
 for(const s of [-1,1]){
   head.ball(skin,s*65,846,5,12,17,10);
   head.ball(gold,s*70,828,14,4,5,4);
   head.ball(red,s*70,815,14,6,11,6);
 }
 // Keep facial detail in the existing head draw call. Two independent relative shapes.
 // Thin curved ribbons follow the face. Layer iris, lid, and lash by depth.
 // All are folded into the head mesh so the eyes share its morph targets.
 head.paint(2);
 function ribbon(side, color, depth, sample, count=24){
   const vs=[], rgb=[], idx=[];
   for(let i=0;i<=count;i++){
     const [x,lo,hi]=sample(i/count);
     for(const y of [lo,hi]){
       const eyeSurface=y>=840&&y<=863&&x>=9;
       const z=(eyeSurface?Math.max(skinDepth(x,y),skinDepth(x,852)+3.4):skinDepth(x,y))+depth+.32;
       vs.push(side*x,y,z);
       const c=new T.Color(typeof color==='function'?color(x,y):color);
       rgb.push(c.r,c.g,c.b);
     }
     const k=i*2;
     if(i) idx.push(k-2,k,k-1,k-1,k,k+1);
   }
   const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vs,3)).setIndex(idx);
   head.add(geo,ink,rgb);
 }
 function lid(x){
   const t=(x-9)/34;
   return 850+4*t+7*Math.sin(t*Math.PI);
 }
 const eyes=head.count();
 for(const s of [-1,1]){
   ribbon(s,0xfff9fa,.25,t=>{
     const x=9+34*t;
     return [x,850+4*t-8*Math.sin(Math.PI*t),lid(x)];
   });
   const oval=(color,z,x,y,w,h)=>ribbon(s,color,z,t=>{
     const a=t*Math.PI, u=x-w*Math.cos(a), v=h*Math.sin(a);
     return [u,y-v,Math.min(lid(u),y+v)];
   });
   // A dark limbal ring around a shaded blue-violet iris.
   oval(0x261d39,.55,24.6,852,9.1,9.45);
   oval((x,y)=>y>853?0x292044:y>849?0x3c3876:y>846?0x535db0:0x72b1dd,.84,24.6,852,8,8.45);
   oval(0x191631,1.1,24.6,852.5,3.8,5.7);
   oval(0x97cfea,1.3,24.6,845.8,3.7,.84);
   oval(0xfffcfa,1.6,24.6-s*4,855,1.88,1.8);
   oval(0xfffafa,1.65,24.6+s*5,848,.85,.85);
   ribbon(s,0x513752,1.48,t=>{
     const x=10+32*t,y=lid(x);
     return [x,y-1.6*Math.sin(t*Math.PI),y];
   });
   ribbon(s,0x91535a,.55,t=>{
     const u=.65+.35*t, y=850+4*u-8*Math.sin(Math.PI*u);
     return [9+34*u,y-.3,y+.68*Math.sin(Math.PI*t)];
   });
 }
 const lashes=head.count();
 for(const s of [-1,1]){
   ribbon(s,0x2e192b,2,t=>{
     const x=9+38*t, y=lid(Math.min(43,x))+Math.max(0,x-43)*.83;
     return [x,y-.35,y-.35+3.55*Math.sin(t*Math.PI)**.67*(.54+t)];
   });
   ribbon(s,ink,2.2,t=>[39+7*t,856+3*t,858+t]);
   ribbon(s,ink,2.2,t=>[40+5*t,855+1*t,856.6-.6*t]);
   ribbon(s,0xbc7978,1,t=>[13+24*t,863+1.7*t+3*Math.sin(t*Math.PI),863+1.7*t+3.65*Math.sin(t*Math.PI)]);
 }
 const brows=head.count();
 for(const s of [-1,1]){
   ribbon(s,0x845565,1.9,t=>{
     const y=870+1.7*t+2.3*Math.sin(Math.PI*t);
     return [11+31*t,y,y+2.3*Math.sin(Math.PI*t)**.6];
   });
 }
 const smile=head.count();
 ribbon(1,0x964650,.7,t=>{
   const x=t*24-12, y=823+.019*x*x+.028*x;
   return [x,y,y+1.08*Math.sin(t*Math.PI)**.45];
 });
 ribbon(1,0xffeadc,.75,t=>[t*8-4,820,820+.67*Math.sin(t*Math.PI)]);
 const endFace=head.count();
 ribbon(1,0xcc7a70,.5,t=>[t*2-1,836+t,836+t+1.4*Math.sin(t*Math.PI)]);
 head.paint(0);
 // Tapered locks sweep from the parting. Interpolate each centre line and section.
 function lock(color,rows){
   const curve=new T.CatmullRomCurve3(rows.map(([y,x,z])=>new V(x,y,z)));
   const pts=[],uv=[],idx=[];
   for(let n=0;n<=10;n++){
     const t=n/10, q=t*(rows.length-1), k=Math.min(rows.length-2,Math.floor(q));
     const p=curve.getPoint(t), w=T.MathUtils.lerp(rows[k][3],rows[k+1][3],q-k);
     const dir=curve.getTangent(t), across=new V(dir.y,-dir.x,0).normalize();
     const up=across.clone().cross(dir);
     for(let i=0;i<=6;i++){
       const a=i*Math.PI/3;
       const point=p.clone().addScaledVector(across,w*Math.sin(a)).addScaledVector(up,w*.38*Math.cos(a));
       pts.push(...point.toArray());uv.push(i/6,t);
       const b=n*7+i;
       if(n&&i)idx.push(b-8,b-7,b,b-8,b,b-1);
     }
   }
   head.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3))
     .setAttribute('uv',new T.Float32BufferAttribute(uv,2)).setIndex(idx),color);
 }
 head.loft(0xd6bacd,[[834,-62,35,6,11],[887,-61,37,16,23],[924,-43,34,22,23],[957,-6,20,10,14]],12);
 lock(0xd6bacd,[[679,-87,72,.3],[739,-74,69,11],[818,-70,52,14],[904,-59,36,15],[949,-21,27,8]]);
 lock(hair,[[677,-77,83,.3],[753,-65,77,10],[818,-66,63,13],[901,-58,51,16],[949,-21,31,7]]);
 lock(hair,[[816,64,42,.3],[858,63,44,11],[896,57,47,18],[940,28,33,17],[959,12,15,6]]);
 lock(0xd6bacd,[[851,-47,67,.3],[883,-40,65,17],[918,-30,62,24],[954,11,31,17]]);
 lock(hair,[[845,-57,67,.4],[883,-48,66,13],[916,-33,63,22],[951,4,35,18],[965,17,14,7]]);
 lock(hair,[[859,-41,77,.3],[880,-29,77,12],[915,-8,73,22],[951,12,40,17],[967,17,15,6]]);
 lock(hair,[[868,-15,81,.3],[894,1,81,13],[920,12,66,15],[955,14,34,12]]);
 lock(hair,[[881,31,74,.3],[904,25,74,14],[935,21,54,17],[961,16,27,7]]);
 lock(hair,[[857,59,60,.3],[886,43,67,13],[920,31,63,19],[957,17,33,10]]);
 // Fine flyaways break the uniform edge of the fringe.
 lock(hair,[[824,59,57,.2],[865,54,64,3],[910,38,72,4],[950,17,45,2]]);
 lock(hair,[[839,-50,69,.2],[882,-36,82,3],[930,-10,68,5],[952,8,42,3]]);
 lock(hair,[[863,-6,84,.2],[896,8,86,3],[928,19,68,4],[956,18,40,2]]);
 lock(hair,[[709,-57,94,.2],[766,-61,90,3],[849,-60,70,4],[902,-49,59,4]]);
 // Short tapered layers break up the temple and follow the jaw.
 for(const side of [-1,1]){
   lock(hair,[[810,side*46,58,.2],[836,side*59,55,8],[875,side*63,51,13],[917,side*47,43,13],[949,side*21,35,4]]);
   lock(hair,[[826,side*46,63,.2],[853,side*53,61,5],[890,side*54,58,7],[930,side*32,47,5]]);
 }
 lock(hair,[[855,-39,78,.1],[884,-17,85,4],[920,5,76,6],[960,16,30,2]]);
 lock(hair,[[860,43,68,.1],[884,31,78,5],[920,24,74,4],[949,18,44,3]]);
 head.finish();
 const face=head.g.children[0], geo=face.geometry, vertices=geo.attributes.position;
 // Painted cheek and temple tones stay attached to the skin.
 const tint=geo.attributes.color;
 for(let i=0;i<eyes;i++){
   const x=Math.abs(vertices.getX(i)), y=vertices.getY(i)+808;
   if(vertices.getZ(i)<25||x>65||y>898) continue;
   const flush=Math.exp(-(((x-37)/18)**2+((y-838)/10)**2));
   tint.setY(i,tint.getY(i)*(1-.13*flush));
   tint.setZ(i,tint.getZ(i)*(1-.06*flush));
 }
 const blink=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 const focus=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 for(let i=eyes;i<endFace;i++){
   const x=Math.abs(vertices.getX(i)), y=vertices.getY(i)+808;
   if(i<lashes){
     blink.setXYZ(i,0,849-y,-12);
   }else if(i<brows){
     blink.setY(i,849+.009*(x-23)**2-y+(y-860)*.28);
     focus.setY(i,-1.6+.065*(x-22));
   }else if(i<smile){
     focus.setY(i,(x-30)*.28);
   }else{
     focus.setY(i,-.023*x*x);
   }
 }
 geo.computeVertexNormals();
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position=[blink,focus];
 face.updateMorphTargets();
 // Bend the fabric below the tie, independently of the joint animation.
 // Two phase-shifted shapes give the hem a later response than the middle.
 const fabrics=[];
 function drape(group,side,length,reach){
   const mesh=group.children[0], geometry=mesh.geometry;
   const points=geometry.attributes.position;
   const shapes=[0,Math.PI/2].map(phase=>{
     const shape=new T.BufferAttribute(new Float32Array(points.count*3),3);
     for(let i=0;i<points.count;i++){
       const t=T.MathUtils.clamp(-points.getY(i)/length,0,1);
       const bend=reach*t*t*Math.sin(phase-2.6*t);
       shape.setXYZ(i,side*bend,.24*bend,-.55*bend);
     }
     return shape;
   });
   // Rest sweep keeps loose panels apart and curves the ends of the ponytail.
   for(let i=0;i<points.count;i++){
     const t=T.MathUtils.clamp(-points.getY(i)/length,0,1);
     points.setX(i,points.getX(i)+side*reach*t*t);
   }
   geometry.computeVertexNormals();
   geometry.morphTargetsRelative=true;
   geometry.morphAttributes.position=shapes;
   mesh.updateMorphTargets();
   fabrics.push({weights:mesh.morphTargetInfluences,side,length});
 }
 let last=0, energy=0;
 // Absolute simulation time. Keep animations deterministic across pause and retry.
 function express(seconds,{dead=false,moving=false,swing=0,dash=0}={}){
   const attack=swing>0||dash>0, idle=!dead&&!moving&&!attack;
   const dt=T.MathUtils.clamp(seconds-last,0,.1);
   if(seconds<=0||seconds<last||dead) energy=0;
   else {
     const drive=attack?1:moving ? .74 : 0;
     energy+=(drive-energy)*(1-Math.exp(-dt*(drive>energy?15:5)));
   }
   last=seconds;
   for(const {weights,side,length} of fabrics){
     const wave=seconds*7.4+side*1.2+(length-438)*.04;
     const rest=dead||seconds===0?0:.12*Math.sin(seconds*2+side);
     weights[0]=energy*Math.cos(wave)+rest;
     weights[1]=energy*Math.sin(wave);
   }
   const phase=seconds%7.3, d=Math.min(Math.abs(phase-2.4),Math.abs(phase-5.7));
   face.morphTargetInfluences[0]=dead?1:attack?0:T.MathUtils.smoothstep(.11-d,0,.09);
   face.morphTargetInfluences[1]=dead||attack?1:0;
   const breath=idle?Math.sin(seconds*2.1):0;
   body.g.position.y=body.g.userData.pivot.y+breath*3;
   head.g.rotation.x=dead ? .12 : attack ? .07:breath*.025;
   head.g.rotation.y=idle ? .08*Math.sin(seconds*1.1):0;
 }
 const tuft=part('ponytail',27,955,-45,head.g);
 // Tied fan of blade-shaped locks. The ends separate, the roots stay gathered.
 for(let i=-5;i<=5;i++){
   const u=i/5, span=Math.abs(u);
   const tip=972+80*Math.cos(i*1.65)+40*Math.sin(i*4);
   const curve=new T.CatmullRomCurve3([
     new V(26,947,-46),new V(26+u*22,976+10*Math.cos(i*3),-83),
     new V(33+u*38,1016+6*span+13*Math.sin(i*4),-122),
     new V(49+u*69,(1017+tip)*.5+12,-156-10*Math.cos(i*3)),
     new V(67+u*103,tip+14*span,-196+19*Math.sin(i*4))
   ]);
   const mesh=new T.TubeGeometry(curve,14,1,6,false), attr=mesh.attributes.position;
   const rgb=[];
   for(let j=0;j<=14;j++){
     const t=j/14, center=curve.getPointAt(t);
     const radius=.3+(6+12*Math.sin(t*Math.PI))*(1-T.MathUtils.smoothstep(t,.49,1));
     for(let k=0;k<=6;k++){
       const idx=j*7+k;
       const point=new V().fromBufferAttribute(attr,idx).sub(center);
       const c=new T.Color(i%3===0?0xd6bacd:hair);
       c.multiplyScalar(.69+.27*(1-t)+.11*Math.cos(2*Math.PI*k/6)+.13*Math.sin(3.14*t));
       rgb.push(c.r,c.g,c.b);
       point.multiplyScalar(radius);
       point.z*=.58;
       point.add(center);
       attr.setXYZ(idx,point.x,point.y,point.z);
     }
   }
   tuft.add(mesh,hair,rgb);
 }
 // Braided vermilion tie, visible from the back.
 for(let j=0;j<24;j++){
   const a=j*Math.PI/12;
   tuft.ball(j%2?red:wine,26+37*Math.cos(a),969+21*Math.sin(a),-68+20*Math.sin(a),9,10,8,-a);
 }
 // The ornament stays anchored while the hair tips trail changes of direction.
 tuft.finish();
 drape(tuft.g,1,90,9);
 for(const s of [-1,1]){
   const side=s<0?'R':'L';
   const leg=part('thigh'+side,s*44,521);
   leg.loft(0x211a32,[[463,s*46,0,47,51,-5*s],[500,s*44,0,48,54],[536,s*42,0,42,48]]);
   leg.finish();
   const shin=part('shin'+side,s*54,330,0,leg.g);
   const X=s*58;
   // The boot overlaps the lower end of the skinned calf.
   shin.loft(ink,[[54,X,3,22,26],[93,X,0,19,22],[144,X,-2,22,26],
     [211,X,-5,30,35],[249,X,-4,31,34],[270,X,-2,31,34,0,-8]]);
   for(const [h,w,d] of [[85,22,25],[237,32,35],[249,32,35]]){
     shin.loft(wine,[[h,X,-3,w,d],[h+7,X,-3,w,d]]);
     shin.line(red,2.3,[X-w*.63,h+7,d-5],[X,h+1,d],[X+w*.63,h+7,d-5]);
   }
   for(const k of [-1,1]){
     shin.line(red,3,[X,241,33],[X+k*16,252,32],[X+k*18,241,34],[X,242,34],[X+k*10,206,34]);
     shin.line(wine,2,[X+k*16,93,18],[X-k*12,126,21],[X+k*17,156,21]);
   }
   shin.ball(gold,X,243,35,4,4,3);
   const ankle=part('ankle'+side,X,59,3,shin.g);
   ankle.loft(ink,[[10,X,12,26,50],[44,X,5,24,35],[66,X,2,21,25]]);
   ankle.ball(ink,X,19,27,26,18,46);
   ankle.ball(ink,X,59,3,22,20,24);

   ankle.loft(0x171225,[[9,X,21,26,54],[16,X,21,27,54],[20,X,20,26,52]]);
   ankle.finish();
   shin.finish();
   const tail=part('sash'+side,s*62,610,-48,body.g);
   tail.loft(red,[[422,s*46,-98,18,4,14*s],[498,s*37,-92,19,6],[575,s*25,-82,17,6],[616,s*8,-78,12,6]]);
   tail.finish();
   drape(tail.g,s,190,19);
   const arm=part('arm'+side,s*87,755,0,body.g);
   if(s>0){
     arm.loft(blue,[[607,151,16,31,33],[649,138,11,33,34],[691,120,4,31,32],[710,111,2,29,32,8]]);
     arm.loft(wine,[[699,116,3,31,33,8],[711,111,2,30,33,8],[714,110,2,19,20,8]]);
     arm.finish();
   }
   const fore=part('foreArm'+side,s*151,620,16,arm.g);
   if(s>0){
     fore.ball(blue,151,620,16,32,32,32);
     fore.loft(blue,[[521,202,51,27,26,9],[567,179,35,33,35],[621,151,16,32,33]]);
   }
   fore.loft(ink,[[506,s*210,55,15,17],[539,s*192,41,17,19],[584,s*170,27,24,25],[606,s*160,20,23,24,6*s]]);
   fore.loft(wine,[[594,s*165,25,25,26,6*s],[604,s*160,20,24,25,6*s]]);
   for(const [h,x,z] of [[521,203,50],[539,192,41]]){
     fore.loft(wine,[[h,s*x,z,18,20,6*s],[h+6,s*(x-3),z-2,18,20,6*s]]);
     fore.loft(gold,[[h,s*x,z,19,21,6*s],[h+2,s*(x-1),z,19,21,6*s]]);
   }
   fore.ball(ink,s*215,492,60,15,24,15,s*.3);
   fore.loft(gold,[[508,s*210,55,18,20],[513,s*209,55,18,20]],12);
   for(let f=0;f<4;f++){
     fore.ball(skin,s*(219-f),474+f*8,71,13-f*.45,4.6,7,s*.12);
   }
   fore.ball(skin,s*207,495,75,6,11,6,-s*.53);
   fore.finish();
   const sleeve=part('sleeve'+side,s*156,620,0,fore.g);
   if(s>0){
     // Open hanging sleeve. A ruled surface between the wrist and the free hem;
     // the second side is crimson lining, joined to the outer cloth at the edge.
     const rail=(...pts)=>new T.CatmullRomCurve3(pts.map(a=>new V(...a)));
     const outer=rail([162,639,12],[226,542,47],[229,475,-18],[234,392,-63],[205,345,-87]);
     const inner=rail([137,622,-10],[143,545,-24],[159,472,-42],[166,423,-66],[179,391,-83]);
     const surface=(t,u)=>{
       const v=inner.getPoint(t).lerp(outer.getPoint(t),u);
       const taper=Math.sin(Math.PI*t)**.55;
       v.y+=taper*(19*Math.sin(u*Math.PI)+11*Math.sin(t*12+u*3));
       v.z+=taper*(28*Math.sin(u*Math.PI)+8*Math.sin(u*7+t*10));
       v.x*=s;
       return v;
     };
     const n=12, m=20;
     for(const d of [1,-1]){
       const pts=[],rgb=[],idx=[];
       for(let j=0;j<=m;j++) for(let k=0;k<=n;k++){
         const t=j/m, u=k/n, v=surface(t,u);
         v.z+=d*(1+8*Math.sin(Math.PI*u)*Math.sin(Math.PI*t));
         pts.push(...v.toArray());
         const c=new T.Color(d<0?wine:blue);
         c.multiplyScalar(.68+.26*Math.sin(u*7+t*10)+.22*u);
         rgb.push(c.r,c.g,c.b);
         if(j&&k){
           const a=j*(n+1)+k, b=a-n-1;
           idx.push(b-1,b,a-1,a-1,b,a);
         }
       }
       sleeve.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)).setIndex(idx),d<0?wine:blue,rgb);
     }
     for(const u of [0,1]){
       const edge=Array.from({length:17},(_,i)=>surface(i/16,u).toArray());
       sleeve.line(u?gold:red,u?2.1:2.8,...edge);
     }
     // Embroidered blossom clusters on both faces of the free sleeve.
     for(const [t,u,r] of [[.68,.48,10],[.81,.73,6],[.55,.32,5]]){
       const center=surface(t,u);
       for(let j=0;j<5;j++){
         const a=j*2*Math.PI/5;
         sleeve.ball(gold,center.x+r*Math.sin(a),center.y+r*Math.cos(a),center.z+10,r*.47,r*.84,3,-a);
       }
     }
     sleeve.finish();
     drape(sleeve.g,s,280,32);
   }
   const sword=part('sword'+side,s*218,486,63,fore.g);
   const p=(y,w,t,z=63)=>[y,s*218,z,w,t];
   sword.loft(ink,[p(424,9,9),p(544,9,9)],10);
   for(let y=438;y<=532;y+=14){
     for(const d of [-1,1]) sword.line(wine,2.5,[s*210,y,63],[s*218,y+6,63+d*10],[s*226,y+12,63]);
   }
   sword.loft(ink,[p(415,34,34),p(426,34,34)]);
   sword.loft(gold,[p(418,36,36),p(423,36,36)]);
   sword.loft(gold,[p(393,11,16),p(415,13,17)],8);
   // A curved ridge and a pale cutting edge stay distinct against the slash effect.
   // Keep the original tip and hilt anchors. Split the section at the ridge.
   const blade=new T.BufferGeometry(), positions=[], colors=[], triangles=[];
   const profile=[[-1,0,0x617cac],[-.78,.68,0x8ba1cf],[0,1,0xadc7f5],
     [.16,.94,0xc0efff],[1,0,0xffffff],[.16,-.94,0xc0efff],
     [0,-1,0xadc7f5],[-.78,-.68,0x8ba1cf]];
   for(let row=0;row<=12;row++){
     const u=row/12, y=46+u*355, z=63+35*(1-u)**2;
     const taper=Math.min(1,u*10);
     for(const [k,[a,b,color]] of profile.entries()){
       positions.push(s*218+b*7*taper,y,z+a*(15+3*u)*taper);
       colors.push(...new T.Color(color).toArray());
       if(row){
         const i=row*8+k, j=row*8+(k+1)%8;
         triangles.push(i-8,i,j-8,i,j,j-8);
       }
     }
   }
   blade.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   blade.setIndex(triangles);
   sword.add(blade,0xadc7f5,colors);
   for(const y of [431,512,533]) sword.loft(gold,[p(y,10,10),p(y+5,10,10)],8);
   sword.g.rotation.z=s*.265;
   sword.finish();
 }
 // Adapted from the Blender Sculpt offsets, in joint-local design units.
 // It is applied once, after the cloth rest shapes, leaving all pivots intact.
 for(const name of ['head','ponytail','sashL','sashR']){
   const geo=joints[name].children.find(o=>o.isMesh).geometry;
   const a=geo.attributes.position, side=name.endsWith('L')?1:-1;
   const smooth=T.MathUtils.smoothstep;
   for(let i=0;i<a.count;i++){
     let x=a.getX(i), y=a.getY(i), z=a.getZ(i);
     if(name==='head'){
       const w=smooth(y+808,789,814)*(1-smooth(y+808,817,853))*smooth(z,4,42);
       x*=1-.105*w;
       y-=2*w;
     }else if(name==='ponytail'){
       const f=smooth(-z,27,112), t=smooth(-y,-10,220)*f;
       x-=12*f;
       z-=24*t;
       y+=22*t;
     }else{
       const t=smooth(-y,40,475);
       x+=side*18*t;
       if(side>0) y+=50*t;
       z-=30*t;
     }
     a.setXYZ(i,x,y,z);
   }
   geo.computeVertexNormals();
 }
 // Bake the head proportion into the mesh and its relative shape keys.
 // Local node scales stay at one for the Blender round trip.
 tuft.g.position.multiplyScalar(.80);
 for(const node of [head.g,tuft.g]){
   const g=node.children.find(o=>o.isMesh).geometry;
   for(const attr of [g.attributes.position,...(g.morphAttributes.position || [])]){
     for(let i=0;i<attr.array.length;i++) attr.array[i]*=.80;
   }
 }
 const torso=makeTorso(root,joints);
 const limbs=makeLimbs(root,joints,material);
 return {root,joints,express,followLegs,dispose(){
   limbs.skeleton.dispose();
   torso.skeleton.dispose();
   torso.material.dispose();
   root.traverse(obj=>obj.geometry?.dispose());
   material.dispose();
 }};
}

// The bind pose is in design units. The body and both upper arms share the
// shoulder vertices, so arm rotation deforms the shoulder instead of opening it.
function makeTorso(root,joints){
 const geometry=new T.BufferGeometry(), positions=[], indices=[], weights=[];
 for(let i=0;i<base.torso.length;i+=4){
   const x=base.torso[i]/100, weight=base.torso[i+3]/100;
   const elbow=weight*(1-T.MathUtils.smoothstep(base.torso[i+1]/100,593,647));
   positions.push(x,base.torso[i+1]/100,base.torso[i+2]/100);
   indices.push(0,x<0?1:2,x<0?3:4,0);
   weights.push(1-weight,weight-elbow,elbow,0);
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 geometry.setIndex(base.triangles);
 geometry.computeVertexNormals();
 const cloth=new T.MeshLambertMaterial({side:T.DoubleSide});
 cloth.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 garment;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n garment=position;');
   shader.fragmentShader='varying vec3 garment;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     vec3 p=garment;
     float x=abs(p.x);
     float edge=p.z>0.?min(p.y-704.-1.73*x,26.-x):min(p.y-795.+.24*x,26.-x);
     float shoulder=65.-x-.46*(p.y-748.);
     float seam=min(-edge,max(shoulder,751.-p.y-.42*x));
     float width=clamp(fwidth(seam),.8,4.);
     vec3 skinTint=vec3(1.,.67,.54);
     vec3 indigo=vec3(.056,.036,.18);
     vec3 red=vec3(.69,.026,.061);
     float fold=sin(.28*(p.y-685.)+.15*p.x+1.4*sin(p.x*.05));
     vec3 textile=indigo*(.95+.14*fold);
     textile=mix(textile,vec3(.80,.43,.13),1.-smoothstep(.45,1.+width,abs(seam-9.)));
     textile=mix(red,textile,smoothstep(5.-width,5.+width,seam));
     textile=mix(vec3(.036,.014,.026),textile,smoothstep(1.,3.,seam));
     // Continuous cross-over lapel below the neckline.
     if(p.z>0. && p.y<705. && x<49.){
       float line=abs(p.x*.81+(p.y-703.)*.605);
       textile=mix(textile,red,1.-smoothstep(2.,2.+width,line));
     }
     float cover=smoothstep(-width,width,seam);
     cover=max(cover,1.-smoothstep(704.,710.,p.y));
     cover*=1.-smoothstep(75.,84.,x);
     // Rising sun on the back, fixed to the bind pose.
     vec2 q=vec2(p.x,p.y-721.);
     float r=length(q);
     if(p.z<0. && q.y>=-3. && r<33. && (r<13. || q.y<0. || (r>17. && cos(atan(q.y,q.x)*22.)>.5)))
       textile=vec3(.88,.52,.18);
     diffuseColor.rgb=mix(skinTint,textile,cover);
   `).replace('#include <opaque_fragment>',`
     outgoingLight=mix(outgoingLight,diffuseColor.rgb,.32);
     outgoingLight*=mix(vec3(.78,.72,.86),vec3(1.03),smoothstep(.05,.22,dot(normal,vec3(-.48,.64,.60))));
     #include <opaque_fragment>`);
 };
 const panel=new T.SkinnedMesh(geometry,cloth);
 panel.name='torso';
 panel.frustumCulled=false;
 root.add(panel);
 root.updateMatrixWorld(true);
 panel.bind(new T.Skeleton([joints.body,joints.armR,joints.armL,joints.foreArmR,joints.foreArmL]));
 return panel;
}

// Preserve the anatomical surface through the knees; both legs share one draw.
function makeLimbs(root,J,material){
 const bones=[J.thighR,J.shinR,J.thighL,J.shinL];
 const pos=[],tri=[],ids=[],weights=[],colors=[];
 for(const s of [-1,1]){
   const offset=pos.length/3, index=s<0?0:2;
   for(let i=0;i<base.thigh.length;i+=3){
     const y=base.thigh[i+1]/100;
     pos.push(s*base.thigh[i]/100,y,base.thigh[i+2]/100);
     const bend=T.MathUtils.smoothstep(y,297,363);
     ids.push(index,index+1,0,0);
     weights.push(bend,1-bend,0,0);
     const c=new T.Color(skin).multiplyScalar(1-.23*T.MathUtils.smoothstep(y,397,458));
     colors.push(c.r,c.g,c.b);
   }
   const faces=s<0?base.legFaces.slice().reverse():base.legFaces;
   for(const i of faces)tri.push(offset+i);
 }
 const geo=new T.BufferGeometry();
 for(const [name,data,size] of [['position',pos,3],['color',colors,3],['finishKind',new Float32Array(pos.length/3*4),4],['skinWeight',weights,4]])
   geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
 geo.setIndex(tri);
 geo.computeVertexNormals();
 const mesh=new T.SkinnedMesh(geo,material);
 mesh.name='bendingJoints';
 mesh.frustumCulled=false;
 root.add(mesh);
 mesh.bind(new T.Skeleton(bones));
 return mesh;
}
