const api = require('../src/view/dev-hud.js');
const assert = require('node:assert/strict');
(function tests(api,assert){
  const c=api.createCounter();
  assert(c.frame(0)===null,"initial sample");
  for(let i=1;i<60;i++)assert(c.frame(i*1000/60)===null,"no early sample");
  assert(Math.abs(c.frame(1000)-60)<1e-8,"60 FPS");
  for(let i=1;i<30;i++)c.frame(1000+i*1000/30);
  assert(Math.abs(c.frame(2000)-30)<1e-8,"30 FPS");
  c.reset();assert(c.frame(3000)===null,"visibility reset");
  assert(c.frame(6000)===null,"long gap reset");
  assert(c.frame(5900)===null,"backward timestamp reset");
  assert(c.frame(NaN)===null,"invalid timestamp");
  const sha="a".repeat(40);
  assert(api.parseBuildInfo({version:"v0",commit:sha}).commit===sha,"valid SHA");
  assert(api.parseBuildInfo({version:"v0",commit:"{{ site.github.build_revision }}"}).commit===null,"unrendered Liquid rejected");
  assert(api.parseBuildInfo(null).version==="未確認","missing metadata");
})(api,(condition,msg)=>assert.ok(condition,msg));
console.log('diagnostics tests passed');
