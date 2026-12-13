// game01: optional development HUD. Call frame() after each successful renderer.render().
(function(root){
  const api = (function createDiagnosticsAPI(){
  "use strict";
  function createCounter(intervalMs=1000){
    let start=null,last=null,frames=0;
    return {
      reset(){start=last=null;frames=0;},
      frame(now){
        if(!Number.isFinite(now))return null;
        if(start===null||now<last||now-last>2000){start=last=now;frames=0;return null;}
        last=now;frames++;
        const elapsed=now-start;
        if(elapsed<intervalMs)return null;
        const fps=frames*1000/elapsed;
        start=now;frames=0;return fps;
      }
    };
  }
  function parseBuildInfo(value){
    const v=value&&typeof value==="object"?value:{};
    return {
      version:typeof v.version==="string"&&/^v[0-9]+(?:\.[0-9]+){0,2}(?:[-.][a-zA-Z0-9]+)*$/.test(v.version)?v.version:"未確認",
      commit:typeof v.commit==="string"&&/^[0-9a-f]{40}$/i.test(v.commit)?v.commit.toLowerCase():null
    };
  }
  function install(options={}){
    const doc=options.document||globalThis.document;
    if(!doc||!doc.body)throw new Error("Diagnostics requires a document body");
    const fetcher=options.fetch||globalThis.fetch;
    const counter=createCounter();
    let build=parseBuildInfo(null),fps=null,disposed=false;
    const el=doc.createElement("div");
    el.id="game01-dev-hud";
    Object.assign(el.style,{position:"fixed",top:"calc(env(safe-area-inset-top, 0px) + 8px)",right:"calc(env(safe-area-inset-right, 0px) + 8px)",zIndex:"10000",padding:"4px 7px",borderRadius:"4px",background:"rgba(8,12,20,.78)",color:"#fff",font:"11px/1.45 ui-monospace,monospace",textAlign:"right",whiteSpace:"nowrap",pointerEvents:"none",userSelect:"none"});
    function draw(){
      el.textContent="FPS "+(fps===null?"—":fps.toFixed(0))+" | "+build.version+" | "+(build.commit?build.commit.slice(0,8):"SHA 未確認");
      el.title=build.commit||"配信元コミット未確認";
    }
    function reset(){counter.reset();fps=null;draw();}
    doc.body.appendChild(el);draw();
    doc.addEventListener("visibilitychange",reset);
    const ready=(async()=>{
      try{
        if(typeof fetcher!=="function")return;
        const url=new URL("./build-info.json",doc.baseURI);
        const response=await fetcher(url.href,{cache:"no-store"});
        if(!response.ok)return;
        const info=parseBuildInfo(await response.json());
        if(!disposed){build=info;draw();}
      }catch(_error){/* The game must remain playable if metadata is unavailable. */}
    })();
    return {
      ready,
      frame(now=globalThis.performance.now()){
        if(disposed||doc.hidden)return;
        const sample=counter.frame(now);
        if(sample!==null){fps=sample;draw();}
      },
      dispose(){if(disposed)return;disposed=true;doc.removeEventListener("visibilitychange",reset);el.remove();}
    };
  }
  return {createCounter,parseBuildInfo,install};
})();
  if(typeof module === 'object' && module.exports) module.exports = api;
  else root.Game01Diagnostics = api;
})(globalThis);
