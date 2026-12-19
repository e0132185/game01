// Three.js r187. Coordinates in design units (500 per world unit), +Z forward.
// One indexed mesh per moving part. Pivots use the same design-space origin.
import * as T from 'three';

const blue=0x433c9b, dark=0x241c43, red=0xd63347, wine=0x922139, gold=0xf4bc64;
const skin=0xffd4bf, hair=0xf7dfdf, rose=0xcd939e, ink=0x342433;
const V=T.Vector3;

export function createHeroModel(){
 const root=new T.Group(), joints={}, material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 root.scale.setScalar(.002);
 function part(name,x=0,y=0,z=0,parent=root){
   const g=new T.Group(), pos=[], colors=[], indices=[];
   g.name=name;
   g.position.set(x,y,z);
   if(parent!==root) g.position.sub(parent.userData.pivot);
   g.userData.pivot=new V(x,y,z);
   parent.add(g);
   joints[name]=g;
   function add(geo,color){
     const attr=geo.attributes.position, base=pos.length/3, c=new T.Color(color);
     for(let i=0;i<attr.count;i++){
       pos.push(attr.getX(i)-x,attr.getY(i)-y,attr.getZ(i)-z);
       colors.push(c.r,c.g,c.b);
     }
     const idx=geo.index;
     for(let i=0;i<(idx?idx.count:attr.count);i++) indices.push(base+(idx?idx.getX(i):i));
     geo.dispose();
   }
   function ball(c,a,b,d,w,h,t,angle=0){
     add(new T.SphereGeometry(1,14,10).scale(w,h,t).rotateZ(angle).translate(a,b,d),c);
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
   ball(wine,s*32,612,-61,42,23,22,-s*.35);
 }
 ball(red,0,615,-78,14,16,10);
 loft(wine,[[485,0,0,90,60],[551,0,0,78,58],[608,0,0,63,51]]);
 loft(red,[[515,0,0,102,77,0,78],[610,0,0,69,56]]);
 loft(blue,[[521,0,0,103,78,0,76],[608,0,0,71,57]]);
 line(red,5,[-49,604,40],[-22,555,69],[16,502,79],[42,467,71]);
 line(red,4,[-20,565,69],[-69,530,53],[-94,508,29]);
 body.finish();
 const head=part('head',0,808,0,body.g);
 head.loft(skin,[[799,0,46,8,9],[812,0,30,36,39],[840,0,10,62,63],[879,0,6,69,67],[923,0,0,63,57],[945,0,0,30,35]]);
 head.ball(rose,0,871,-21,75,68,74);
 head.ball(hair,0,885,-18,82,89,84);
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
 head.ball(skin,0,839,73,3,4,3);
 // Swept fringe, single side lock and comb.
 // Uneven swept bangs, with a clear opening around the eyes.
 for(const [x,y,z,b,w] of [[-63,819,53,-56,12],[-53,853,63,-38,17],[-33,869,76,-19,18],[-20,882,79,0,16],[1,868,78,16,13],[42,880,65,33,15],[62,839,46,53,15]]){
   head.loft(hair,[[y,x,z,.6,.6],[y+(907-y)*.53,x*.65+b*.35,z+2,w*.67,7],[907,b,75-b*b*.009,w,12],[939,b*.65+9,48,w+3,16],[961,14,15,8,7]],12);
 }
 head.loft(hair,[[669,-74,77,1,1],[739,-66,72,12,8],[820,-68,54,14,11],[900,-61,33,17,18]]);
 head.finish();
 const face=head.g.children[0], geo=face.geometry, vertices=geo.attributes.position;
 const blink=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 const focus=new T.BufferAttribute(new Float32Array(vertices.count*3),3);
 for(let i=eyes;i<endFace;i++){
   const x=Math.abs(vertices.getX(i)), y=vertices.getY(i)+808;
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
 geo.morphTargetsRelative=true;
 geo.morphAttributes.position=[blink,focus];
 face.updateMorphTargets();
 // Absolute simulation time. Keep animations deterministic across pause and retry.
 function express(seconds,{dead=false,moving=false,swing=0,dash=0}={}){
   const attack=swing>0||dash>0, idle=!dead&&!moving&&!attack;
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
   shin.loft(ink,[[10,X,12,26,50],[44,X,5,24,35],[92,X,0,19,21],[330,X,0,25,28]]);
   shin.ball(ink,X,19,27,26,18,46);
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
   const arm=part('arm'+side,s*87,755,0,body.g);
   arm.ball(skin,s*87,746,0,29,33,30);
   arm.loft(skin,[[514,s*206,55,14,16],[609,s*156,22,19,20],[744,s*87,0,28,30]]);
   arm.loft(wine,[[696,s*110,0,39,42,10*s],[736,s*93,0,30,34,10*s]]);
   arm.loft(gold,[[695,s*110,0,40,43,10*s],[700,s*109,0,40,43,10*s]]);
   arm.loft(blue,[[571,s*176,28,45,53,24*s],[645,s*137,8,34,38],[722,s*105,0,30,34]]);
   arm.loft(gold,[[568,s*176,28,46,54,24*s],[573,s*176,28,46,54,24*s]]);
   arm.loft(ink,[[506,s*210,55,17,19],[594,s*165,28,23,24]]);
   arm.ball(skin,s*218,486,63,17,27,18,s*.38);
   arm.ball(skin,s*207,488,74,9,16,9);
   arm.finish();
   const sleeve=part('sleeve'+side,s*156,620,0,arm.g);
   const rows=[[182,s*188,-108,1,2],[304,s*192,-79,38,34,34*s],[440,s*162,-46,45,42],[564,s*153,-10,45,42],[644,s*140,0,27,26]];
   sleeve.loft(blue,rows);
   sleeve.loft(gold,rows.map(([y,x,z,w,t,k=0])=>[y+s*k,x+s*w,z,2,3]),8);
   for(const d of [-1,1]){
     sleeve.line(red,2,[s*175,380,-62+d*38],[s*169,433,-48+d*42],[s*142,485,-33+d*41]);
   }
   sleeve.finish();
   const sword=part('sword'+side,s*218,486,63,arm.g);
   const p=(y,w,t,z=63)=>[y,s*218,z,w,t];
   sword.loft(ink,[p(424,9,9),p(544,9,9)],10);
   sword.loft(gold,[p(417,30,30),p(425,30,30)]);
   sword.loft(0x8797bb,[p(46,0,0,98),p(70,6,9,91),p(240,7,11,69),p(418,7,12)],6);
   sword.g.rotation.z=s*.265;
   sword.finish();
 }
 return {root,joints,express,dispose(){
   root.traverse(obj=>obj.geometry?.dispose());
   material.dispose();
 }};
}
