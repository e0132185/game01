// タッチ（仮想スティック・ボタン）とキーボード。行動は onAction で通知し、移動は move() で読む。
const $ = id => document.getElementById(id);

export function createInput({ onAction, onEnter }) {
  const K = new Set();
  let jx = 0, jy = 0, jid = null, jcx = 0, jcy = 0;

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    K.add(k);
    if (e.repeat) return;
    if (k === 'j' || k === ' ') onAction('attack');
    else if (k === 'k' || k === 'shift') onAction('dodge');
    else if (k === 'l' || k === 'e') onAction('special');
    else if (k === 'enter') onEnter();
  });
  addEventListener('keyup', e => K.delete(e.key.toLowerCase()));
  addEventListener('blur', () => K.clear());
  addEventListener('contextmenu', e => e.preventDefault());

  const joy = $('joy'), knob = $('knob');
  function jmv(e) {
    let dx = e.clientX - jcx, dy = e.clientY - jcy;
    const m = Math.hypot(dx, dy), R = 52;
    if (m > R) { dx *= R / m; dy *= R / m; }
    jx = dx / R; jy = dy / R;
    if (Math.hypot(jx, jy) < 0.15) jx = jy = 0;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  }
  joy.addEventListener('pointerdown', e => {
    e.preventDefault(); jid = e.pointerId;
    try { joy.setPointerCapture(jid); } catch (_) { /* 古い Safari */ }
    const r = joy.getBoundingClientRect(); jcx = r.left + r.width / 2; jcy = r.top + r.height / 2; jmv(e);
  });
  joy.addEventListener('pointermove', e => { if (e.pointerId === jid) jmv(e); });
  const jend = e => { if (e.pointerId === jid) { jid = null; jx = jy = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);
  const btn = (id, a) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); onAction(a); });
  btn('bA', 'attack'); btn('bD', 'dodge'); btn('bS', 'special');

  function move() {
    let mx = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0) + jx;
    let mz = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0) + jy;
    const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    return { mx, mz };
  }
  return { move };
}
