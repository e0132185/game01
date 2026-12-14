import * as THREE from 'three';

// 夜明け前の空と二重の山稜。継ぎ目が出ないよう方位は整数周期で合成する。
export function makeSky(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(155, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      float ridge(float a) {
        return .042*sin(7.*a)+.019*cos(18.*a)+.011*sin(37.*a)+.005*cos(83.*a)+.002*sin(171.*a);
      }
      void main() {
        vec3 dir = normalize(ray);
        float h = dir.y, a = atan(dir.x,dir.z);
        vec3 c = mix(vec3(.52,.21,.22),vec3(.091,.048,.18),smoothstep(.015,.23,h));
        c = mix(c,vec3(.009,.008,.045),smoothstep(.16,.55,h));
        float moon = distance(dir,normalize(vec3(.095,.162,-1.)));
        c += vec3(.47,.27,.18)*exp(-moon*13.);
        c = mix(c,vec3(1.,.91,.72),1.-smoothstep(.036,.038,moon));
        c = mix(c,vec3(.135,.083,.19),1.-smoothstep(.084,.087,h-ridge(a)));
        c = mix(c,vec3(.05,.03,.092),1.-smoothstep(.042,.045,h-.75*ridge(a+2.)));
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;
  scene.add(sky);
  return sky;
}
