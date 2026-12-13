// 起動：データを読み込み、sim・view・input をつなぎ、固定時間刻みのループを回す。
import { createWorld, step, queueAction, drainEvents } from './sim/world.js';
import { createView } from './view/view.js';
import { createInput } from './input/input.js';
import { unlock } from './view/audio.js';

const $ = id => document.getElementById(id);
const loadJson = p => fetch(p).then(r => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); });

async function boot() {
  if (typeof window.THREE === 'undefined') { $('start').textContent = '読み込めませんでした'; return; }
  const [combat, fxCfg, content] = await Promise.all([loadJson('data/combat.json'), loadJson('data/fx.json'), loadJson('data/content.json')]);
  const view = createView($('stage'), fxCfg, combat, content);
  let world = null;
  const input = createInput({
    onAction: a => { if (world && world.phase === 'play') queueAction(world, a); },
    onEnter: () => { if (!world && !$('start').disabled) begin(); },
  });

  function begin() {
    unlock();
    $('title').hidden = true; $('end').hidden = true;
    world = createWorld(combat, (Math.random() * 2 ** 31) | 0);
    view.reset(world);
    view.handle(drainEvents(world));
  }
  $('start').addEventListener('click', begin);
  $('again').addEventListener('click', begin);
  $('start').disabled = false; $('start').textContent = 'はじめる';

  const FIX = combat.fixedStep;
  let last = performance.now(), acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(combat.maxFrame, (now - last) / 1000); last = now;
    if (world) {
      acc += dt;
      while (acc >= FIX) { step(world, input.move(), FIX); acc -= FIX; }
      view.handle(drainEvents(world));
    }
    view.frame(dt);
  }
  requestAnimationFrame(loop);
}

boot().catch(err => { console.error(err); $('start').textContent = '読み込めませんでした'; });
