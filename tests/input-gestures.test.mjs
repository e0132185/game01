// Event-handler contract test, not a real Safari gesture test.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const source = readFileSync(new URL('../src/input/input.js', import.meta.url), 'utf8');
const factory = new Function('document', 'addEventListener', source.replace('export function','function') + '\nreturn createInput;');
(function runInputTests(createInput,assert){
  const listeners=new Map();
  function target(name,parent=null){
    const t={name,parent,hidden:false,style:{},handlers:{},
      addEventListener(type,fn,opts){(this.handlers[type]??=[]).push({fn,opts});},
      contains(el){for(let n=el;n;n=n.parent)if(n===this)return true;return false;},
      getBoundingClientRect(){return {left:0,top:0,width:140,height:140};},setPointerCapture(){}};
    return t;
  }
  const doc=target('document'),win=target('window'),elements={};
  for(const k of ['title','end','stage','joy','knob','bA','bD','bS','start','again'])elements[k]=target(k,doc);
  elements.start.parent=elements.title;elements.again.parent=elements.end;elements.knob.parent=elements.joy;
  doc.getElementById=id=>elements[id];doc.hidden=false;elements.end.hidden=true;
  const actions=[];let enters=0;
  const api=createInput({onAction:a=>actions.push(a),onEnter:()=>enters++},doc,win.addEventListener.bind(win));
  function send(t,type,extra={}){
    const e={target:t,cancelable:true,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...extra};
    for(let n=t;n;n=n.parent)for(const h of n.handlers[type]||[])h.fn(e);
    return e;
  }
  assert(!send(elements.start,'touchend').defaultPrevented,'title click precursor preserved');
  elements.title.hidden=true;
  for (const id of ['keepPortrait', 'cameraMode', 'heroMode']) {
    const button = Object.assign(target(id, doc), { id });
    assert(!send(button, 'touchend').defaultPrevented, id + ' tap works in combat');
  }
  for(const id of ['bA','bD','bS']){
    for(const event of ['touchstart','touchend'])assert(elements[id].handlers[event].every(h=>h.opts?.passive===false),'nonpassive '+event);
  }
  for(let i=0;i<10;i++){
    send(elements.bA,'pointerdown',{pointerId:i+10});
    assert(send(elements.bA,'touchstart').defaultPrevented,'combat touchstart prevented');
    assert(send(elements.bA,'touchend').defaultPrevented,'combat touchend prevented');
  }
  assert(actions.length===10&&actions.every(x=>x==='attack'),'one attack per pointerdown');
  send(elements.joy,'pointerdown',{pointerId:1,clientX:122,clientY:70});
  assert(api.move().mx===1,'stick active');
  send(elements.bD,'pointerdown',{pointerId:2});
  send(elements.bD,'touchend');
  assert(api.move().mx===1&&actions.at(-1)==='dodge','simultaneous stick and button');
  send(elements.joy,'pointerdown',{pointerId:3,clientX:70,clientY:122});
  send(elements.joy,'pointerup',{pointerId:3});
  assert(api.move().mx===1,'second finger does not steal stick');
  send(elements.joy,'lostpointercapture',{pointerId:1});
  assert(api.move().mx===0&&api.move().mz===0,'lost capture reset');
  send(elements.joy,'pointerdown',{pointerId:4,clientX:122,clientY:70});send(win,'blur');
  assert(api.move().mx===0,'blur reset');
  send(elements.joy,'pointerdown',{pointerId:5,clientX:122,clientY:70});doc.hidden=true;send(doc,'visibilitychange');doc.hidden=false;
  assert(api.move().mx===0,'visibility reset');
  for(const type of ['touchend','gesturestart','gesturechange','dblclick'])assert(send(elements.stage,type).defaultPrevented,'gameplay '+type);
  assert(!send(elements.stage,'touchend',{cancelable:false}).defaultPrevented,'noncancelable event');
  elements.end.hidden=false;
  assert(!send(elements.again,'touchend').defaultPrevented,'retry click precursor preserved');
  assert(!send(elements.again,'dblclick').defaultPrevented,'menu double click not intercepted');
  send(win,'keydown',{key:'j',repeat:false});send(win,'keydown',{key:'j',repeat:true});
  assert(actions.at(-1)==='attack'&&actions.length===12,'keyboard action and repeat guard');
  send(win,'keydown',{key:'Enter',repeat:false});assert(enters===1,'Enter path preserved');
})((args,doc,add)=>factory(doc,add)(args),(condition,msg)=>assert.ok(condition,msg));
console.log('input gesture contract tests passed');
