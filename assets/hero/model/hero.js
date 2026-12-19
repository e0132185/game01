// Three.js r187. Coordinates in design units (500 per world unit), +Z forward.
// One indexed mesh per moving part. Pivots use the same design-space origin.
import * as T from 'three';
import base from './hm08.js';

const blue=0x383285, dark=0x201d43, red=0xe33748, wine=0x8a1738, gold=0xeeb869;
const skin=0xffd4bf, hair=0xe6daea, rose=0xcd939e, ink=0x342433;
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
     outgoingLight+=vFinish.x*(.85*smoothstep(.77,.92,gleam)+.35*edge)*mix(base,vec3(1.),.45);
     float silk=1.-smoothstep(.035,.14,abs(normal.y-.38));
     outgoingLight+=vFinish.y*silk*.14*base;
     // Retain separation between pale locks in bright overhead light.
     if(vFinish.y>.5) {
       vec3 strand=outgoingLight/(.83+.36*outgoingLight);
       outgoingLight=strand*mix(vec3(.72,.67,.83),vec3(1.04),lightBand)
         +vec3(.13,.11,.14)*silk;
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
       outgoingLight+=vec3(.18,.135,.22)*arcs*mask;
     }
     // Ink at grazing angles and a narrow reflected light on the inner edge.
     float rim=smoothstep(.62,.87,edge);
     outgoingLight+=vec3(.065,.048,.085)*rim*(.4+lightBand);
     outgoingLight=mix(outgoingLight,base*.19+vec3(.017,.009,.026),smoothstep(.86,.99,edge)*.86);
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
   function add(geo,color,rgb){
     const attr=geo.attributes.position, base=pos.length/3, c=new T.Color(color);
     const metal=color===gold||name.startsWith('sword')&&color!==ink;
     const sheen=color===hair||color===rose||color===0xd6bacd;
     for(let i=0;i<attr.count;i++){
       // Pattern coordinates in the rest pose: animation must not slide the print.
       const silk=name.startsWith('sleeve') && color===blue;
       finishes.push(+metal,+sheen,silk?Math.abs(attr.getX(i)):0,silk?attr.getY(i):0);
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
     add(new T.SphereGeometry(1,w<15?8:16,w<15?6:12).scale(w,h,t).rotateZ(angle).translate(a,b,d),c);
   }
   function line(c,r,...points){
     add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),points.length*3,r,6,false),c);
   }
   // Rings: height, center x/z, half width/depth, optional hem tilt and front point.
   function loft(c,rows,n=20){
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
   return {g,loft,ball,line,finish,add,count:()=>pos.length/3};
 }
 const body=part('body',0,590), {loft,ball,line}=body;
 loft(ink,[[790,0,0,35,33],[797,0,0,33,31]]);
 for(const s of [-1,1]){
   line(ink,2.8,[s*23,792,21],[0,759,54],[-s*28,741,63]);
 }
 ball(gold,0,759,54,9,9,4);ball(0x53c6ae,0,759,58,6,6,3);
 loft(red,[[603,0,0,68,54],[625,0,0,58,49],[674,0,0,56,47],[681,0,0,59,48]]);
 loft(ink,[[621,0,0,62,53],[666,0,0,59,50]]);
 for(const y of [640,646]) loft(gold,[[y,0,0,64,55],[y+4,0,0,64,55]]);
 for(const s of [-1,1]){
   line(gold,4,[0,643,56],[s*20,654,57],[s*24,639,58],[0,643,58],[s*9,616,65]);
   ball(gold,s*9,603,67,5,15,5);
   // Layered obi bow and the crossed back collar.
   loft(red,[[582,s*44,-68,18,8],[612,s*42,-78,40,18],[653,s*52,-69,30,11,15*s],[663,s*56,-66,23,6,14*s]]);
   line(wine,6,[s*6,619,-92],[s*45,623,-94],[s*74,640,-84]);
   line(gold,2,[s*4,627,-94],[s*42,635,-94],[s*79,655,-78]);
 }
 // Five-petal crest echoes the falling blossoms and the sash embroidery.
 for(let i=0;i<5;i++){
   const a=i*2*Math.PI/5;
   ball(gold,11*Math.sin(a),741+11*Math.cos(a),-59,4,8,2,-a);
 }
 ball(red,0,741,-60,4,4,2);
 ball(wine,0,616,-92,19,20,12);
 ball(gold,0,619,-101,12,13,5);
 ball(0x53c6ae,0,619,-106,7,8,4);
 // Folded shoulder wrap, dark inner edge and a crossed sash at the small of the back.
 for(const s of [-1,1]){
   loft(wine,[[557,s*104,-87,1,1],[604,s*75,-92,24,7,14*s],[637,s*55,-86,26,10,18*s],[654,s*24,-80,11,4]]);
   line(gold,2,[s*103,561,-89],[s*91,615,-99],[s*67,645,-98],[s*26,651,-86]);
 }
 // Separate wrap panels overlap at the centre; red piping follows the free edges.
 loft(wine,[[494,0,0,86,60],[541,0,0,84,59],[609,0,0,63,52]]);
 loft(blue,[[522,0,-4,102,69,0,41],[611,0,-3,71,55]]);
 for(const s of [-1,1]){
   const tip=s>0?447:459;
   const rows=[
     [[-63,612,36],[0,614,61],[60,612,37]],
     [[-87,555,39],[-19,559,78],[39,560,69]],
     [[-100,504,24],[-42,500,73],[18,515,83]],
     [[-32,tip,78],[-32,tip,78],[-32,tip,78]]
   ];
   const pts=[],idx=[],rgb=[],trim=[[],[]];
   for(let j=0;j<4;j++){
     const [a,b,c]=rows[j].map(([x,y,z])=>new V(s*x,y,z+(s<0?7:0)));
     for(let i=0;i<=12;i++){
       const u=i/12, v=a.clone().lerp(c,u);
       v.z+=4*u*(1-u)*(b.z-(a.z+c.z)/2);
       pts.push(...v.toArray());
       if(i===0||i===12)trim[i/12].push(v.toArray());
       rgb.push(...new T.Color(blue).multiplyScalar(.68+.3*u).toArray());
       if(i&&j){const k=j*13+i;idx.push(k-14,k-13,k-1,k-1,k-13,k);}
     }
   }
   body.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)).setIndex(idx),blue,rgb);
   for(const edge of trim) line(red,3.7,...edge);
 }
 body.finish();
 const head=part('head',0,808,0,body.g);
 // Rounded jaw with a separate chin and cheek plane. Retain the eye-line at y=851.
 head.loft(skin,[[798,0,47,6,7],[802,0,39,19,21],[810,0,28,32,38],
   [822,0,20,47,50],[838,0,13,60,60],[850,0,10,65,64],[873,0,6,68,67],
   [902,0,2,68,62],[925,0,0,60,55],[946,0,0,30,35]],48);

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
   for(let j=0;j<=18;j++){
     const t=j/18, v=spine.getPoint(t), w=2+14*Math.sin(Math.PI*t)**.65;
     rings.push([v.y,v.x,v.z,w,w*.62]);
   }
   head.loft(i%3===0?0xd6bacd:hair,rings,12);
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
 function ribbon(side, color, depth, sample, count=24){
   const vs=[], rgb=[], idx=[];
   for(let i=0;i<=count;i++){
     const [x,lo,hi]=sample(i/count);
     for(const y of [lo,hi]){
       const z=74.6-.0078*x*x-.003*(y-851)**2+depth;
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
   return 850+5*t+8*Math.sin(t*Math.PI);
 }
 const eyes=head.count();
 for(const s of [-1,1]){
   ribbon(s,0xfff6f2,.25,t=>{
     const x=9+34*t;
     return [x,850+5*t-10*Math.sin(Math.PI*t),lid(x)];
   });
   const oval=(color,z,x,y,w,h)=>ribbon(s,color,z,t=>{
     const a=t*Math.PI, u=x-w*Math.cos(a), v=h*Math.sin(a);
     return [u,y-v,Math.min(lid(u),y+v)];
   });
   oval(0x211932,.55,24,851.3,9.1,10.8);
   oval((x,y)=>y>854?0x30295e:y>849?0x4256a4:y>845?0x398bc1:0x699eca,.84,24,851.6,7.9,9.9);
   oval(0x161635,1.1,24,853,4.3,6.8);
   oval(0x88cfe9,1.3,24,844.5,3.4,1.1);
   oval(0xfffcfa,1.6,24-s*4,856,2.55,2.25);
   oval(0xfffafa,1.65,24+s*5,847,1.05,1.1);
   ribbon(s,0x713851,.55,t=>[29+14*t,841.5+13*t*t,842+13*t*t+Math.sin(Math.PI*t)*.6]);
 }
 const lashes=head.count();
 for(const s of [-1,1]){
   ribbon(s,0x28172a,2,t=>{
     const x=9+39*t, y=lid(Math.min(43,x))+Math.max(0,x-43)*1.45;
     return [x,y-.6,y-.6+4.3*Math.sin(t*Math.PI)**.6*(.5+t)];
   });
   ribbon(s,ink,2.2,t=>[36+11*t,858+4*t,861+t]);
   ribbon(s,0xb67177,1,t=>[13+23*t,864+3*t+3*Math.sin(t*Math.PI),864+3*t+4*Math.sin(t*Math.PI)]);
 }
 const brows=head.count();
 for(const s of [-1,1]){
   ribbon(s,0x88485d,1.9,t=>{
     const y=870+5*t+3*Math.sin(Math.PI*t);
     return [10+32*t,y,y+2.6*Math.sin(Math.PI*t)**.5];
   });
 }
 const smile=head.count();
 ribbon(1,0x964650,.7,t=>{
   const x=t*19-9, y=824+.017*x*x+.045*x;
   return [x,y,y+1.45*Math.sin(t*Math.PI)**.4];
 });
 const endFace=head.count();
 head.loft(0xffc5ad,[[836,0,73,1,1],[839,0,73,2.2,3],[847,0,72,1,2]],8);
 // Tapered locks sweep from the parting. Interpolate each centre line and section.
 function lock(color,rows){
   const curve=new T.CatmullRomCurve3(rows.map(([y,x,z])=>new V(x,y,z)));
   const rings=[];
   for(let n=0;n<=16;n++){
     const t=n/16, q=t*(rows.length-1), k=Math.min(rows.length-2,Math.floor(q));
     const p=curve.getPoint(t), width=T.MathUtils.lerp(rows[k][3],rows[k+1][3],q-k);
     rings.push([p.y,p.x,p.z,width,.56*width]);
   }
   head.loft(color,rings,14);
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
 head.finish();
 const face=head.g.children[0], geo=face.geometry, vertices=geo.attributes.position;
 // Painted cheek and temple tones stay attached to the skin.
 const tint=geo.attributes.color;
 for(let i=0;i<eyes;i++){
   const x=Math.abs(vertices.getX(i)), y=vertices.getY(i)+808;
   if(vertices.getZ(i)<25||x>65||y>898) continue;
   const flush=Math.exp(-(((x-37)/18)**2+((y-838)/10)**2));
   tint.setY(i,tint.getY(i)*(1-.34*flush));
   tint.setZ(i,tint.getZ(i)*(1-.16*flush));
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
     focus.setY(i,(x-30)*.4);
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
   // Permanent outward sweep keeps the loose corners clear of the heels.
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
   const tip=733+112*span+19*Math.sin(i*4);
   const curve=new T.CatmullRomCurve3([
     new V(26,947,-46),new V(25+u*29,984-span*7,-88),
     new V(34+u*62,962+span*9,-134),
     new V(46+u*79,890+span*24,-151-13*Math.cos(i*3)),
     new V(67+u*85,tip+45,-155+18*Math.sin(i*4)),
     new V(49+u*101,tip,-129+23*Math.sin(i*4))
   ]);
   const mesh=new T.TubeGeometry(curve,24,1,10,false), attr=mesh.attributes.position;
   const rgb=[];
   for(let j=0;j<=24;j++){
     const t=j/24, center=curve.getPointAt(t);
     const radius=.3+(7+14*Math.sin(t*Math.PI))*(1-T.MathUtils.smoothstep(t,.68,1));
     for(let k=0;k<=10;k++){
       const idx=j*11+k;
       const point=new V().fromBufferAttribute(attr,idx).sub(center);
       const c=new T.Color(i%3===0?0xd6bacd:hair);
       c.multiplyScalar(.69+.27*(1-t)+.11*Math.cos(2*Math.PI*k/10)+.13*Math.sin(3.14*t));
       rgb.push(c.r,c.g,c.b);
       point.multiplyScalar(radius).add(center);
       attr.setXYZ(idx,point.x,point.y,point.z);
     }
   }
   tuft.add(mesh,hair,rgb);
 }
 // Three swept comb teeth with a vermilion inlay.
 for(let j=0;j<3;j++){
   const rootX=25+12*j;
   const ridge=[new V(rootX,933,36),new V(34+22*j,960-8*j,40),
     new V(11+37*j,994-16*j,33),new V(-32+64*j,985-5*j,24)];
   if(j===1) ridge[3].set(10,1024,20);
   const curve=new T.CatmullRomCurve3(ridge);
   const pts=[],idx=[],stripe=[];
   for(let k=0;k<=16;k++){
     const t=k/16, center=curve.getPoint(t), tangent=curve.getTangent(t);
     const width=17*Math.sin(t*Math.PI)**.85;
     const across=new V(tangent.y,-tangent.x,0).normalize();
     for(const a of [-1,0,1]){
       const v=center.clone().addScaledVector(across,width*a);
       if(!a){v.z+=.36*width; stripe.push(v.toArray());}
       pts.push(...v.toArray());
     }
     if(k) for(let a=0;a<2;a++){
       const v=k*3+a; idx.push(v-3,v-2,v,v,v-2,v+1);
     }
   }
   tuft.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)).setIndex(idx),ink);
   tuft.line(red,2.6,...stripe.slice(1,12));
 }
 tuft.finish();
 for(const s of [-1,1]){
   const side=s<0?'R':'L';
   const leg=part('thigh'+side,s*44,521);
   const thigh=new T.BufferGeometry();
   const coords=base.thigh.map((v,i)=>v*(i%3===0?s:1)/100);
   thigh.setAttribute('position',new T.Float32BufferAttribute(coords,3));
   thigh.setIndex(s>0?base.legFaces:base.legFaces.slice().reverse());
   leg.add(thigh,skin);
   leg.loft(ink,[[320,s*54,0,28,30],[425,s*49,0,41,49,0,-14]]);
   leg.loft(gold,[[421,s*49,0,42,50,0,-14],[429,s*49,0,42,50,0,-14]]);
   leg.finish();
   const shin=part('shin'+side,s*54,330,0,leg.g);
   const X=s*58;
   shin.loft(ink,[[53,X,2,22,26],[92,X,0,19,21],[330,X,0,25,28]]);
   const ankle=part('ankle'+side,X,59,3,shin.g);
   ankle.loft(ink,[[10,X,12,26,50],[44,X,5,24,35],[66,X,2,21,25]]);
   ankle.ball(ink,X,19,27,26,18,46);
   ankle.ball(ink,X,59,3,22,20,24);
   ankle.finish();
   shin.loft(wine,[[74,X,0,26,29],[122,X,0,19,23],[240,X,0,32,35],[300,X,1,29,35],[338,X,0,38,41,0,-11]]);
   for(const [h,w,d] of [[74,27,30],[338,39,42]]) shin.loft(gold,[[h,X,0,w,d,0,h>300?-11:0],[h+4,X,0,w,d,0,h>300?-11:0]]);
   shin.line(gold,2,[X,80,29],[X,128,24],[X,260,36],[X,344,42]);
   for(const [y,w] of [[114,23],[294,33]]) shin.loft(dark,[[y,X,0,w,w+5],[y+10,X,0,w,w+5]]);
   for(const d of [-1,1])shin.line(dark,5,[X,296,40],[X+d*22,305,42],[X+d*24,291,43],[X,296,46],[X+d*12,251,43]);
   shin.finish();
   const tail=part('sash'+side,s*62,610,-48,body.g);
   tail.loft(wine,[[134,s*142,-106,1,1],[246,s*127,-98,32,9,25*s],[440,s*107,-74,26,13],[610,s*53,-45,20,14]]);
   for(const h of [252,316,375])for(let j=0;j<5;j++){
     const a=j*2*Math.PI/5;
     tail.ball(gold,s*(150-h*.1)+8*Math.sin(a),h+8*Math.cos(a),-112+(h-250)*.15,4,5,2);
   }
   tail.finish();
   drape(tail.g,s,476,48);
   const arm=part('arm'+side,s*87,755,0,body.g);
   // A single flared shoulder plate, open at the inner arm.
   arm.loft(blue,[[603,s*151,16,38,39],[652,s*139,7,39,40],[708,s*109,0,26,32]]);
   arm.loft(wine,[[687,s*112,0,44,44,-12*s],[701,s*109,0,39,40,-7*s],[739,s*98,0,36,37,11*s]]);
   for(const [h,x,w,tilt] of [[687,112,44,-12],[737,98,37,11]])
     arm.loft(gold,[[h,s*x,0,w+1,w+1,tilt*s],[h+3,s*x,0,w+1,w+1,tilt*s]]);
   for(let j=0;j<5;j++){
     const a=j*2*Math.PI/5;
     arm.ball(gold,s*89+6*Math.cos(a),721+6*Math.sin(a),33,4,4,2);
   }
   arm.finish();
   const fore=part('foreArm'+side,s*151,620,16,arm.g);
   fore.ball(blue,s*151,620,16,37,37,39);
   fore.loft(blue,[[553,s*171,26,47,51,30*s],[594,s*163,23,45,47,10*s],[628,s*151,16,35,40]]);
   fore.loft(dark,[[551,s*171,26,46,51,30*s],[554,s*171,26,46,51,30*s]]);
   fore.loft(gold,[[552,s*171,26,48,52,30*s],[555,s*171,26,48,52,30*s]]);
   fore.loft(ink,[[506,s*210,55,17,19],[594,s*165,28,23,24]]);
   fore.ball(ink,s*215,492,60,15,24,15,s*.3);
   fore.loft(gold,[[508,s*210,55,18,20],[513,s*209,55,18,20]],12);
   for(let f=0;f<4;f++){
     fore.ball(skin,s*(219-f),474+f*8,71,13-f*.45,4.6,7,s*.12);
   }
   fore.ball(skin,s*207,495,75,6,11,6,-s*.53);
   fore.finish();
   const sleeve=part('sleeve'+side,s*156,620,0,fore.g);
   // Open hanging sleeve. A ruled surface between the wrist and the free hem;
   // the second side is crimson lining, joined to the outer cloth at the edge.
   const rail=(...pts)=>new T.CatmullRomCurve3(pts.map(a=>new V(...a)));
   const outer=rail([155,641,12],[210,577,19],[174,485,-50],[204,373,-78],
                    [176,269,-98],[146,165,-117]);
   const inner=rail([145,635,-12],[126,529,-14],[105,441,-36],[93,326,-64],
                    [128,244,-93],[146,165,-117]);
   const surface=(t,u)=>{
     const v=inner.getPoint(t).lerp(outer.getPoint(t),u);
     const taper=Math.sin(Math.PI*t)**.55;
     v.y+=taper*(19*Math.sin(u*Math.PI)+11*Math.sin(t*12+u*3));
     v.z+=taper*(28*Math.sin(u*Math.PI)+8*Math.sin(u*7+t*10));
     v.x*=s;
     return v;
   };
   const n=16, m=32;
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
   for(const t of [.27,.62]){
     const cord=Array.from({length:12},(_,i)=>{
       const u=i/11, a=t+.13*(1-u), v=surface(a,u);
       v.z+=2+8*Math.sin(Math.PI*u)*Math.sin(Math.PI*a);
       return v.toArray();
     });
     sleeve.line(red,1.7,...cord);
   }
   sleeve.finish();
   drape(sleeve.g,s,438,48);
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
   const profile=[[-1,0,0x192046],[-.78,.68,0x303058],[0,1,0x647fb5],
     [.16,.94,0xc0efff],[1,0,0xffffff],[.16,-.94,0xc0efff],
     [0,-1,0x647fb5],[-.78,-.68,0x303058]];
   for(let row=0;row<=12;row++){
     const u=row/12, y=46+u*355, z=63+35*(1-u)**2;
     const taper=Math.min(1,u*10);
     for(const [k,[a,b,color]] of profile.entries()){
       positions.push(s*218+b*11*taper,y,z+a*(17+6*u)*taper);
       colors.push(...new T.Color(color).toArray());
       if(row){
         const i=row*8+k, j=row*8+(k+1)%8;
         triangles.push(i-8,i,j-8,i,j,j-8);
       }
     }
   }
   blade.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   blade.setIndex(triangles);
   sword.add(blade,0x647fb5,colors);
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
       x+=45*t-12*f;
       z-=24*t;
       y+=22*t;
     }else{
       const t=smooth(-y,40,475);
       x+=side*(34*t-36*Math.sin(t*Math.PI));
       if(side>0) y+=50*t;
       z-=30*t;
     }
     a.setXYZ(i,x,y,z);
   }
   geo.computeVertexNormals();
 }
 // Bake the head proportion into the mesh and its relative shape keys.
 // Local node scales stay at one for the Blender round trip.
 tuft.g.position.multiplyScalar(.88);
 for(const node of [head.g,tuft.g]){
   const g=node.children.find(o=>o.isMesh).geometry;
   for(const attr of [g.attributes.position,...(g.morphAttributes.position || [])]){
     for(let i=0;i<attr.array.length;i++) attr.array[i]*=.88;
   }
 }
 const torso=makeTorso(root,joints);
 return {root,joints,express,dispose(){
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
   positions.push(x,base.torso[i+1]/100,base.torso[i+2]/100);
   indices.push(0,x<0?1:2,0,0);
   weights.push(1-weight,weight,0,0);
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
     float shoulder=55.-x-.36*(p.y-748.);
     float seam=min(-edge,max(shoulder,751.-p.y-.42*x));
     float width=clamp(fwidth(seam),.8,4.);
     vec3 skinTint=vec3(1.,.67,.54);
     vec3 indigo=vec3(.047,.029,.238);
     vec3 red=vec3(.69,.026,.061);
     float fold=sin(p.y*.18+.14*p.x+1.4*sin(p.x*.05));
     vec3 textile=indigo*(.95+.14*fold);
     textile=mix(red,textile,smoothstep(5.-width,5.+width,seam));
     textile=mix(vec3(.036,.014,.026),textile,smoothstep(1.,3.,seam));
     // Continuous cross-over lapel below the neckline.
     if(p.z>0. && p.y<705. && x<49.){
       float line=abs(p.x*.81+(p.y-703.)*.605);
       textile=mix(textile,red,1.-smoothstep(2.,2.+width,line));
     }
     float cover=smoothstep(-width,width,seam);
     cover=max(cover,1.-smoothstep(704.,710.,p.y));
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
 panel.bind(new T.Skeleton([joints.body,joints.armR,joints.armL]));
 return panel;
}
