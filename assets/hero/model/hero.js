// Three.js r187. Coordinates in design units (500 per world unit), +Z forward.
// One indexed mesh per moving part. Pivots use the same design-space origin.
import * as T from 'three';

const blue=0x433c9b, dark=0x241c43, red=0xd63347, wine=0x922139, gold=0xf4bc64;
const skin=0xffd4bf, hair=0xf7dfdf, rose=0xcd939e, ink=0x342433;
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
     outgoingLight+=vFinish.y*silk*.26*base;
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
       else colors.push(c.r,c.g,c.b);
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
 loft(blue,[[580,0,0,52,42],[650,0,0,53,44],[717,0,6,77,61],[747,0,-3,72,57],[779,0,-7,42,38]]);
 loft(skin,[[709,0,20,1,51],[736,0,20,38,52],[765,0,0,92,38],[780,0,0,58,32],[798,0,0,24,22],[850,0,0,23,22]]);
 loft(ink,[[783,0,0,48,35],[792,0,0,38,32]]);
 for(const s of [-1,1]){
   line(red,6,[s*34,784,19],[s*45,745,43],[s*28,710,65],[0,674,56]);
   line(ink,3,[s*29,784,23],[0,766,40],[s*41,745,45]);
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
   [902,0,2,68,62],[925,0,0,60,55],[946,0,0,30,35]],36);
 head.ball(rose,0,878,-25,72,65,70);
 head.ball(hair,0,888,-20,78,84,77);
 // Swept sections gather at the high tie. Dark underlayers show between ridges.
 for(let i=-4;i<=4;i++){
   const u=i/4, a=Math.abs(u);
   head.loft(i%2?0xe6bcc5:hair,[
     [803+24*a,u*48,-27,2,2],[824+13*a,u*55,-61+29*a*a,13,10],
     [861,u*65,-87+43*a*a,17,13],[895,u*66,-94+44*a*a,17,14],
     [932,u*50+8,-80+29*a*a,15,12],[958,u*20+21,-51,8,7]
   ],12);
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
 const eyes=head.count();
 for(const s of [-1,1]){
   const a=s*25;
   head.ball(0xfff8f4,a,851,67,15,9,5,s*.15);
   head.ball(0x202244,s*24,851,71,8.6,9.7,3);
   head.ball(0x4367b3,s*24,850,72,7.1,8,3);
   head.ball(0x65cbee,s*24,847,73,5.8,4.1,2.7);
   head.ball(0x171735,s*24,853,74,4.4,6.3,2);
   head.ball(0xffffff,s*24-3,856,76,2.7,2.4,1);
   head.ball(0xf5fbff,s*24+3,848,76,1.1,1.1,.6);
 }
 const lashes=head.count();
 for(const s of [-1,1]){
   head.line(ink,2.1,[s*10,855,74],[s*21,861,76],[s*33,862,71],[s*41,861,64],[s*46,864,58]);
   head.line(ink,1.1,[s*33,861,71],[s*39,858,67],[s*42,854,63]);
 }
 const brows=head.count();
 for(const s of [-1,1]){
   head.line(0x894e65,1.6,[s*12,871,74],[s*25,875,70],[s*40,874,62]);
 }
 const smile=head.count();
 head.line(0x9b4852,1.2,[-11,826,71],[-3,823,72],[5,823,72],[11,825,71]);
 const endFace=head.count();
 head.loft(0xffceb8,[[836,0,73,1,1],[839,0,73,2.2,3],[847,0,72,1,2]],8);
 // Tapered locks sweep from the parting. Interpolate each centre line and section.
 function lock(color,rows){
   const curve=new T.CatmullRomCurve3(rows.map(([y,x,z])=>new V(x,y,z)));
   const rings=[];
   for(let n=0;n<=9;n++){
     const t=n/9, q=t*(rows.length-1), k=Math.min(rows.length-2,Math.floor(q));
     const p=curve.getPoint(t), width=T.MathUtils.lerp(rows[k][3],rows[k+1][3],q-k);
     rings.push([p.y,p.x,p.z,width,.56*width]);
   }
   head.loft(color,rings,8);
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
 head.finish();
 const face=head.g.children[0], geo=face.geometry, vertices=geo.attributes.position;
 const blink=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 const focus=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 for(let i=eyes;i<endFace;i++){
   const x=Math.abs(vertices.getX(i)), y=vertices.getY(i)+808;
   // Seat eyes and lashes against the cheek instead of protruding in profile.
   const z=vertices.getZ(i);
   if(i<lashes){
     vertices.setZ(i,5+69*Math.sqrt(1-(x/72)**2)+(z-69)*.49);
   }else if(i<smile){
     vertices.setZ(i,75.5-0.007*x*x+(z-70)*.38);
   }
   if(i<lashes){
     blink.setXYZ(i,0,849-y,-12);
   }else if(i<brows){
     blink.setY(i,850+.009*(x-23)**2-y+(y-860)*.55);
     focus.setY(i,-2.5+.09*(x-22));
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
 for(let i=-3;i<=3;i++){
   const a=i*19;
   // Curved, tapered locks follow the tie through the apex to the tips.
   const curve=new T.CatmullRomCurve3([
     new V(25,941,-38),new V(29+a*.45,972,-86),
     new V(44+a,963+Math.abs(i)*6,-129),
     new V(55+a*1.43,911+Math.abs(i)*15,-162),
     new V(48+a*1.65,850+Math.abs(i)*28,-149)
   ]);
   const lock=new T.TubeGeometry(curve,16,1,10,false);
   const attr=lock.attributes.position;
   for(let j=0;j<=16;j++){
     const center=curve.getPointAt(j/16);
     const radius=1+24*Math.sin(Math.PI*(j+3)/19);
     for(let k=0;k<=10;k++){
       const idx=j*11+k;
       const point=new V().fromBufferAttribute(attr,idx).sub(center).multiplyScalar(radius).add(center);
       attr.setXYZ(idx,point.x,point.y,point.z);
     }
   }
   tuft.add(lock,i%2?hair:0xe6bcc5);
 }
 for(let i=-1;i<=1;i++){
   tuft.loft(ink,[[940,32,28,14,8],[966,31+i*31,22,20,13],[994,19+i*44,18,10,5],[1008,-4+i*44,17,1,1]]);
   tuft.line(red,3,[30,947,38],[30+i*29,963,37],[21+i*44,989,25]);
 }
 // Lacquered ribbon at the back of the knot.
 for(const s of [-1,1]){
   tuft.loft(red,[[848,48+s*83,-170,1,1],[903,49+s*75,-177,12,6],[949,45+s*50,-166,17,7],[970,40+s*24,-144,9,5]]);
   tuft.line(gold,2,[45+s*36,957,-158],[47+s*57,940,-176],[49+s*68,917,-183]);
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
   sleeve.finish();
   drape(sleeve.g,s,438,64);
   const sword=part('sword'+side,s*218,486,63,fore.g);
   const p=(y,w,t,z=63)=>[y,s*218,z,w,t];
   sword.loft(ink,[p(424,9,9),p(544,9,9)],10);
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
       positions.push(s*218+b*9*taper,y,z+a*(14+5*u)*taper);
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
