// Three.js r187. Coordinates in design units (500 per world unit), +Z forward.
// One indexed mesh per moving part. Pivots use the same design-space origin.
import * as T from 'three';

const blue=0x383285, dark=0x201d43, red=0xe33748, wine=0x8a1738, gold=0xeeb869;
const skin=0xffd4bf, hair=0xeed6df, rose=0xcd939e, ink=0x342433;
const V=T.Vector3;

export function createHeroModel(){
 const root=new T.Group(), joints={}, material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 // Keep r187 lighting, fog and morph targets. Per-vertex finish avoids extra draws.
 material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 finishKind; varying vec2 vFinish;\n'+
     shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finishKind;');
   shader.fragmentShader='varying vec2 vFinish;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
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
     const sheen=color===hair||color===rose||color===0xe6bcc5;
     for(let i=0;i<attr.count;i++){
       finishes.push(+metal,+sheen);
       pos.push(attr.getX(i)-x,attr.getY(i)-y,attr.getZ(i)-z);
       if(rgb) colors.push(rgb[i*3],rgb[i*3+1],rgb[i*3+2]);
       else {
         const h=attr.getY(i);
         const shade=sheen ? .76+.24*T.MathUtils.smoothstep(h,810,960)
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
     geo.setAttribute('finishKind',new T.Float32BufferAttribute(finishes,2));
     geo.setIndex(indices);
     geo.computeVertexNormals();
     g.add(new T.Mesh(geo,material));
   }
   return {g,loft,ball,line,finish,add,count:()=>pos.length/3};
 }
 const body=part('body',0,590), {loft,ball,line}=body;
 loft(blue,[[580,0,0,52,42],[650,0,0,53,44],[711,0,4,74,59],[743,0,-6,75,54],[779,0,-11,42,36]]);
 loft(skin,[[709,0,20,1,51],[736,0,20,38,52],[765,0,0,92,38],[780,0,0,58,32],[798,0,0,24,22],[850,0,0,23,22]]);
 loft(ink,[[783,0,0,48,35],[792,0,0,38,32]]);
 for(const s of [-1,1]){
   line(red,6,[s*34,784,19],[s*45,745,43],[s*28,710,65],[0,674,56]);
   line(ink,3,[s*29,784,23],[0,766,40],[s*10,772,36]);
 }
 ball(gold,0,766,42,10,10,5);ball(0x53c6ae,0,766,46,7,7,4);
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
   line(red,5,[s*32,779,-35],[s*53,753,-47],[s*37,717,-54],[0,684,-53]);
   line(gold,1.8,[s*50,748,-49],[s*32,718,-57],[0,692,-56]);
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
   line(ink,8,[s*42,786,-23],[s*72,756,-36],[s*51,724,-48],[s*12,683,-51]);
   line(gold,2,[s*42,788,-31],[s*72,756,-44],[s*51,724,-56],[s*12,683,-59]);
   line(red,4,[s*26,789,24],[s*46,759,41],[s*51,743,46],[s*30,711,62],[0,677,53]);
   line(gold,1.6,[s*26,787,29],[s*44,754,45],[s*46,740,52],[s*26,711,65],[0,682,57]);
   loft(wine,[[557,s*104,-87,1,1],[604,s*75,-92,24,7,14*s],[637,s*55,-86,26,10,18*s],[654,s*24,-80,11,4]]);
   line(gold,2,[s*103,561,-89],[s*91,615,-99],[s*67,645,-98],[s*26,651,-86]);
 }
 loft(wine,[[485,0,0,90,60],[551,0,0,78,58],[608,0,0,63,51]]);
 loft(red,[[515,0,0,102,77,0,78],[610,0,0,69,56]]);
 loft(blue,[[521,0,0,103,78,0,76],[608,0,0,71,57]]);
 line(red,5,[-49,604,40],[-22,555,69],[16,502,79],[42,467,71]);
 line(red,4,[-20,565,69],[-69,530,53],[-94,508,29]);
 body.finish();
 const head=part('head',0,808,0,body.g);
 // Rounded jaw with a separate chin and cheek plane. Retain the eye-line at y=851.
 head.loft(skin,[[798,0,47,6,7],[802,0,39,19,21],[810,0,28,32,38],
   [822,0,20,47,50],[838,0,13,60,60],[850,0,10,65,64],[873,0,6,68,67],
   [902,0,2,68,62],[925,0,0,60,55],[946,0,0,30,35]],48);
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
   head.loft(i%3===0?0xe6bcc5:hair,rings,12);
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
   oval((x,y)=>y>854?0x30295e:y>849?0x4256a4:y>845?0x398bc1:0x77d9ec,.84,24,851.6,7.9,9.9);
   oval(0x161635,1.1,24,853,4.3,6.8);
   oval(0x99f4ff,1.3,24,844.5,3.4,1.1);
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
 head.loft(0xe6bcc5,[[834,-62,35,6,11],[887,-61,37,16,23],[924,-43,34,22,23],[957,-6,20,10,14]],12);
 lock(0xe6bcc5,[[679,-87,72,.3],[739,-74,69,11],[818,-70,52,14],[904,-59,36,15],[949,-21,27,8]]);
 lock(hair,[[677,-77,83,.3],[753,-65,77,10],[818,-66,63,13],[901,-58,51,16],[949,-21,31,7]]);
 lock(hair,[[816,64,42,.3],[858,63,44,11],[896,57,47,18],[940,28,33,17],[959,12,15,6]]);
 lock(0xe6bcc5,[[851,-47,67,.3],[883,-40,65,17],[918,-30,62,24],[954,11,31,17]]);
 lock(hair,[[845,-57,67,.4],[883,-48,66,13],[916,-33,63,22],[951,4,35,18],[965,17,14,7]]);
 lock(hair,[[859,-41,77,.3],[880,-29,77,12],[915,-8,73,22],[951,12,40,17],[967,17,15,6]]);
 lock(hair,[[868,-15,81,.3],[894,1,81,13],[920,12,66,15],[955,14,34,12]]);
 lock(hair,[[881,31,74,.3],[904,25,74,14],[935,21,54,17],[961,16,27,7]]);
 lock(hair,[[857,59,60,.3],[886,43,67,13],[920,31,63,19],[957,17,33,10]]);
 // Small lacquer flower on the fixed parting, independent of the ponytail spring.
 for(let i=0;i<5;i++){
   const a=i*2*Math.PI/5;
   head.ball(i%2?red:wine,53+13*Math.sin(a),935+13*Math.cos(a),56,8,14,5,-a);
 }
 head.ball(gold,53,935,61,7,7,4);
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
       const c=new T.Color(i%3===0?0xe6bcc5:hair);
       c.multiplyScalar(.69+.27*(1-t)+.11*Math.cos(2*Math.PI*k/10)+.13*Math.sin(3.14*t));
       rgb.push(c.r,c.g,c.b);
       point.multiplyScalar(radius).add(center);
       attr.setXYZ(idx,point.x,point.y,point.z);
     }
   }
   tuft.add(mesh,hair,rgb);
 }
 for(let i=-1;i<=1;i++){
   tuft.loft(ink,[[940,32,28,14,8],[966,31+i*31,22,20,13],[994,19+i*44,18,10,5],[1008,-4+i*44,17,1,1]]);
   tuft.line(red,3,[30,947,38],[30+i*29,963,37],[21+i*44,989,25]);
 }
 // Lacquered ribbon at the back of the knot.
 for(const s of [-1,1]){
   tuft.loft(red,[[813,64+s*95,-187,1,1],[877,53+s*86,-193,13,6],[924,41+s*68,-189,14,7],[957,36+s*36,-173,12,6],[976,28+s*20,-139,8,5]]);
   tuft.line(gold,2,[36+s*36,957,-180],[41+s*68,924,-197],[53+s*86,877,-200],[64+s*95,814,-189]);
 }
 tuft.finish();
 for(const s of [-1,1]){
   const side=s<0?'R':'L';
   const leg=part('thigh'+side,s*44,521);
   leg.loft(skin,[[321,s*54,0,26,29],[450,s*48,0,42,50],[512,s*44,0,44,51]]);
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
   arm.loft(skin,[[711,s*107,0,26,26],[735,s*94,0,30,31],[754,s*81,0,30,28],
     [766,s*75,0,23,23],[772,s*69,0,9,12]]);
   // Braided shoulder seam bridges the arm and the collar.
   arm.line(ink,4,[s*88,738,33],[s*78,766,24],[s*75,772,0],[s*78,766,-24],[s*88,738,-33]);
   arm.line(gold,1.7,[s*91,738,33],[s*82,766,25],[s*79,773,0],[s*82,766,-25],[s*91,738,-33]);
   arm.loft(skin,[[615,s*151,18,20,21],[744,s*87,0,28,30]]);
   arm.loft(wine,[[696,s*110,0,39,42,10*s],[736,s*93,0,30,34,10*s]]);
   arm.loft(gold,[[695,s*110,0,40,43,10*s],[700,s*109,0,40,43,10*s]]);
   // Keep the shoulder pivot and sleeve bind pose. Overlap the two cuffs at the elbow.
   arm.loft(blue,[[606,s*154,18,36,40],[645,s*137,8,34,38],[722,s*105,0,30,34]]);
   // Three overlapping lacquered lames follow the deltoid, with silk lacing.
   for(let j=0;j<3;j++){
     const x=s*(115-j*6), y=680+19*j;
     arm.loft(j===2?red:wine,[[y,x,0,42,47,8*s,6],[y+9,x,0,42,47,8*s,6],
       [y+27,x-8*s,0,32,37,8*s,4]]);
     arm.loft(j===2?gold:ink,[[y,x,0,43,48,8*s,6],[y+3,x,0,43,48,8*s,6]]);
     for(const d of [-1,1]) for(const k of [-1,1])
       arm.ball(gold,x+s*k*14,y+8+k*3,d*45,2.8,3.5,2.8);
   }
   arm.finish();
   const fore=part('foreArm'+side,s*151,620,16,arm.g);
   fore.ball(blue,s*151,620,16,36,37,40);
   fore.loft(blue,[[571,s*176,28,45,53,24*s],[620,s*151,16,36,40]]);
   fore.loft(gold,[[568,s*176,28,46,54,24*s],[573,s*176,28,46,54,24*s]]);
   fore.loft(ink,[[506,s*210,55,17,19],[594,s*165,28,23,24]]);
   fore.ball(ink,s*215,492,60,15,24,15,s*.3);
   fore.loft(gold,[[508,s*210,55,18,20],[513,s*209,55,18,20]],12);
   for(let f=0;f<4;f++){
     fore.ball(skin,s*(219-f),474+f*8,71,13-f*.45,4.6,7,s*.12);
   }
   fore.ball(skin,s*207,495,75,6,11,6,-s*.53);
   fore.finish();
   const sleeve=part('sleeve'+side,s*156,620,0,fore.g);
   // Drape: varying width, curved hem and alternating ridges, with a wine lining.
   const rows=[[182,188,-108,1,2],[252,196,-97,25,20],[322,189,-78,41,30],
     [392,171,-59,47,35],[472,154,-37,43,31],[566,152,-10,42,36],[644,140,0,26,26]];
   const pleats=new T.BufferGeometry(), pts=[], rgb=[], idx=[], n=32;
   rows.forEach(([y,x,z,w,t],j)=>{
     for(let k=0;k<n;k++){
       const a=k*2*Math.PI/n, u=Math.sin(a), v=Math.cos(a);
       const fold=Math.cos(5*a+j*.32), wave=.15*fold;
       const hem=j===1||j===2?u*22:0;
       pts.push(s*(x+w*u),y+hem,z+t*v*(1+wave));
       const c=new T.Color(j===0?red:k===8?red:j===1?0xa72b56:j===2?0x5639ac:blue);
       c.multiplyScalar(.8+.24*fold+.12*v);
       rgb.push(c.r,c.g,c.b);
       if(j){
         const b=j*n+k,d=j*n+(k+1)%n;
         if(s>0) idx.push(b-n,d-n,b,b,d-n,d);
         else idx.push(b-n,b,d-n,b,d,d-n);
       }
     }
   });
   pleats.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   pleats.setIndex(idx);
   sleeve.add(pleats,blue,rgb);
   sleeve.loft(gold,rows.map(([y,x,z,w],j)=>[y+(j===1||j===2?22:0),s*(x+w),z,2,3]),8);
   // Piping follows the sweep of the hem rather than a flat horizontal band.
   for(const d of [-1,1]){
     sleeve.line(gold,2,[s*164,267,-88+d*4],[s*179,275,-87+d*24],
       [s*204,292,-85+d*26],[s*229,318,-80+d*6]);
   }
   sleeve.loft(wine,rows.map(([y,x,z,w,t])=>[y+3,s*(x-w*.85),z,Math.max(1,w*.23),t*.65]),10);
   // Blossom inlays on both faces of the silk. Interpolate the same triangles
   // as the pleats so the petals conform to the folds during animation.
   for(const d of [-1,1]){
     const stitch=(u,v)=>{
       const k=(d===1?n:n/2)+u, j=Math.floor(v), f=v-j, l=Math.floor(k), b=k-l;
       const at=(row,col)=>new V().fromArray(pts,3*(row*n+col%n));
       const q=b+f<=1 ? at(j,l).multiplyScalar(1-b-f).addScaledVector(at(j,l+1),b).addScaledVector(at(j+1,l),f)
         : at(j+1,l+1).multiplyScalar(b+f-1).addScaledVector(at(j+1,l),1-b).addScaledVector(at(j,l+1),1-f);
       q.z+=d*1.2;
       return q.toArray();
     };
     for(const [x,y,r] of [[-1.4,2.55,1],[1.8,3.03,.61],[.3,2.03,.43]]){
       const pos=[],tri=[];
       for(let petal=0;petal<5;petal++){
         const a=petal*2*Math.PI/5+.25;
         const base=pos.length/3;
         for(let k=0;k<=6;k++){
           const t=k/6;
           for(const edge of [-1,1]){
             const w=edge*Math.sin(t*Math.PI)*.49;
             pos.push(...stitch(x+r*(1.95*t*Math.cos(a)-w*Math.sin(a)),
               y+r*.108*(1.95*t*Math.sin(a)+w*Math.cos(a))));
           }
           const i=base+k*2;
           if(k) tri.push(i-2,i-1,i,i,i-1,i+1);
         }
       }
       sleeve.add(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setIndex(tri),gold);
     }
   }
   sleeve.finish();
   drape(sleeve.g,s,438,64);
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
 return {root,joints,express,dispose(){
   root.traverse(obj=>obj.geometry?.dispose());
   material.dispose();
 }};
}
