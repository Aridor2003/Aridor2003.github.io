// Shared tools for the 3D models on this site (battery, watch, ...).
// Goal: draw as little as possible, as cheaply as possible, and stop drawing when nothing changes.
import * as T from './three.bundle.js';

export const coarse = matchMedia('(pointer:coarse)').matches;          // phones and tablets
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// Renderer sized for the device. High-density phone screens don't need MSAA,
// and a pixel ratio above ~1.5 costs a lot of fill rate for little visible gain.
export function renderer(box, label) {
  const dpr = devicePixelRatio || 1;
  const R = new T.WebGLRenderer({ antialias: !coarse && dpr < 1.5, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = T.ACESFilmicToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.autoUpdate = false;           // shadows are redrawn only when the model itself moves
  R.shadowMap.needsUpdate = true;
  const max = Math.min(dpr, coarse ? 1.5 : 2), min = Math.min(dpr, 1);
  let ratio = max; R.setPixelRatio(ratio);
  box.append(R.domElement);
  R.domElement.setAttribute('role', 'img');
  R.domElement.setAttribute('aria-label', label);
  // Adaptive resolution: watch the time between frames while animating and step the pixel ratio
  // down when the device can't keep up, and back up after it has been smooth for a while.
  let sum = 0, n = 0, good = 0, prev = 0;
  const quality = {
    frame(t) {                                  // call once per drawn frame with the rAF time
      const d = prev ? t - prev : 0; prev = t;
      if (!d || d > 250) return;               // first frame after a pause
      sum += d; n++;
      if (n < 24) return;
      const avg = sum / n; sum = n = 0;
      if (avg > 24 && ratio > min) { ratio = Math.max(min, +(ratio - .25).toFixed(2)); good = 0; apply(); }
      else if (avg < 18 && ratio < max && ++good >= 3) { ratio = Math.min(max, +(ratio + .25).toFixed(2)); good = 0; apply(); }
    },
    pause() { prev = 0 },
    get ratio() { return ratio }
  };
  function apply() { const w = box.clientWidth, h = box.clientHeight; R.setPixelRatio(ratio); R.setSize(w, h); }
  return { R, quality };
}

// Draw loop that only runs while something changes. tick(t, dt) returns true while it is still animating.
// Auto-rotation on a phone is drawn at 30 fps, and stops after a while so an idle page doesn't drain the battery.
export function loop({ box, R, quality, tick, controls, idleStopMs = 45000, snap = .3 }) {
  let raf = 0, busy = 0, last = 0, lastDraw = 0, vis = true, shown = !document.hidden, touched = performance.now();
  const H = hud(R, box);
  if (perf && controls) { controls.autoRotate = true; idleStopMs = Infinity; }
  const run = () => vis && shown;
  function wake() { busy = 30; touched = performance.now(); if (!raf && run()) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    if (t === last) return;                 // never draw twice for the same screen refresh
    const onlySpin = controls?.autoRotate && busy <= 0;
    if (onlySpin && coarse && !perf && t - lastDraw < 30) { raf = requestAnimationFrame(frame); return; }   // ~30 fps spin
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; lastDraw = t;
    // OrbitControls damping is per frame: at 5% a slow phone needs seconds to catch up with the finger.
    // Make it time-based and snappy (about 30% per 60 Hz frame), the same on every device.
    if (controls?.enableDamping) controls.dampingFactor = 1 - Math.pow(1 - snap, dt * 60);
    const s = performance.now(), moving = tick(t, dt);
    H?.frame(t, performance.now() - s);
    if (onlySpin && coarse) quality.pause(); else quality.frame(t);   // the 30 fps spin is on purpose, not a slow device
    if (controls?.autoRotate && performance.now() - touched > idleStopMs) controls.autoRotate = false;
    if (moving) busy = 30;
    // tick() can call wake() itself (OrbitControls fires 'change' while updating), so only ask for
    // a frame if one isn't already queued: otherwise every refresh draws twice, then four times...
    if ((busy-- > 0 || controls?.autoRotate) && run()) { if (!raf) raf = requestAnimationFrame(frame); }
    else quality.pause();
  }
  new IntersectionObserver(e => { vis = e[0].isIntersecting; vis ? wake() : quality.pause(); }).observe(box);
  document.addEventListener('visibilitychange', () => { shown = !document.hidden; shown ? wake() : quality.pause(); });
  for (const ev of ['pointerdown', 'wheel', 'keydown']) R.domElement.addEventListener(ev, () => { touched = performance.now(); }, { passive: true });
  return { wake };
}

// Measurement overlay, only when the address ends in #perf. In that mode the model keeps spinning
// at full rate so the numbers show what the device can do.
export const perf = location.hash === '#perf';
export function hud(R, box) {
  if (!perf) return null;
  const el = document.createElement('pre');
  el.style.cssText = 'position:absolute;inset-block-start:8px;inset-inline-start:8px;margin:0;padding:8px 10px;font:12px/1.35 ui-monospace,monospace;background:#000c;color:#fff;border-radius:4px;z-index:5;pointer-events:none;white-space:pre;direction:ltr;text-align:left';
  box.append(el);
  const gl = R.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  let n = 0, js = 0, jsMax = 0, gaps = [], prev = 0, resizes = 0, t0 = performance.now(), lastInput = 0, lat = [];
  new ResizeObserver(() => resizes++).observe(box);
  for (const ev of ['pointermove', 'pointerdown']) R.domElement.addEventListener(ev, () => { if (!lastInput) lastInput = performance.now(); }, { passive: true });
  return {
    frame(t, jsMs) {
      n++; js += jsMs; jsMax = Math.max(jsMax, jsMs);
      if (prev) gaps.push(t - prev); prev = t;
      if (lastInput) { lat.push(performance.now() - lastInput); lastInput = 0; }
      const now = performance.now();
      if (now - t0 < 1000) return;
      gaps.sort((a, b) => a - b);
      const q = p => gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))].toFixed(1) : '-';
      const i = R.info.render, c = R.domElement;
      el.textContent = `fps ${Math.round(n * 1000 / (now - t0))}   frame gap median ${q(.5)} ms, worst ${q(.99)} ms\n` +
        `js per frame ${(js / n).toFixed(1)} ms (max ${jsMax.toFixed(1)})\n` +
        `input to frame ${lat.length ? Math.max(...lat).toFixed(0) + ' ms' : '-'}\n` +
        `canvas ${c.width}x${c.height}  ratio ${R.getPixelRatio()}  dpr ${devicePixelRatio}\n` +
        `draws ${i.calls}  triangles ${i.triangles}  resizes ${resizes}\n` +
        `gpu ${String(gpu).slice(0, 70)}`;
      n = js = jsMax = 0; gaps = []; lat = []; t0 = now;
    }
  };
}

// Faster replacement for toCreasedNormals: numeric vertex keys and flat arrays instead of
// string keys and a Vector3 per face. Same result (split normals at edges sharper than `angle`).
export function creased(g, angle = Math.PI / 3) {
  const cos = Math.cos(angle), pa = g.attributes.position.array, idx = g.index ? g.index.array : null;
  const nt = (idx ? idx.length : pa.length / 3) / 3, P = new Float32Array(nt * 9), F = new Float32Array(nt * 3);
  const vid = new Int32Array(nt * 3), keys = new Map();
  for (let c = 0; c < nt * 3; c++) {
    const v = idx ? idx[c] : c, x = pa[v * 3], y = pa[v * 3 + 1], z = pa[v * 3 + 2];
    P[c * 3] = x; P[c * 3 + 1] = y; P[c * 3 + 2] = z;
    const qx = Math.round(x * 100), qy = Math.round(y * 100), qz = Math.round(z * 100);   // 0.01 mm grid
    const k = Math.max(Math.abs(qx), Math.abs(qy), Math.abs(qz)) < 65536
      ? (qx + 65536) * 17179869184 + (qy + 65536) * 131072 + (qz + 65536)          // exact in a double (51 bits)
      : qx + ',' + qy + ',' + qz;
    let id = keys.get(k); if (id === undefined) keys.set(k, id = keys.size); vid[c] = id;
  }
  for (let t = 0; t < nt; t++) {              // face normals, (C-B) x (A-B) like three.js
    const o = t * 9, ax = P[o] - P[o + 3], ay = P[o + 1] - P[o + 4], az = P[o + 2] - P[o + 5],
      cx = P[o + 6] - P[o + 3], cy = P[o + 7] - P[o + 4], cz = P[o + 8] - P[o + 5];
    let nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax; const l = Math.hypot(nx, ny, nz) || 1;
    F[t * 3] = nx / l; F[t * 3 + 1] = ny / l; F[t * 3 + 2] = nz / l;
  }
  const nv = keys.size, cnt = new Int32Array(nv + 1);   // faces around each welded vertex (CSR)
  for (let c = 0; c < nt * 3; c++) cnt[vid[c] + 1]++;
  for (let i = 0; i < nv; i++) cnt[i + 1] += cnt[i];
  const fill = cnt.slice(0, nv), around = new Int32Array(nt * 3);
  for (let c = 0; c < nt * 3; c++) around[fill[vid[c]]++] = (c / 3) | 0;
  const N = new Float32Array(nt * 9);
  for (let c = 0; c < nt * 3; c++) {
    const t = (c / 3) | 0, fx = F[t * 3], fy = F[t * 3 + 1], fz = F[t * 3 + 2], v = vid[c];
    let sx = 0, sy = 0, sz = 0;
    for (let j = cnt[v]; j < cnt[v + 1]; j++) {
      const u = around[j] * 3, gx = F[u], gy = F[u + 1], gz = F[u + 2];
      if (fx * gx + fy * gy + fz * gz > cos) { sx += gx; sy += gy; sz += gz; }
    }
    const l = Math.hypot(sx, sy, sz) || 1; N[c * 3] = sx / l; N[c * 3 + 1] = sy / l; N[c * 3 + 2] = sz / l;
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.BufferAttribute(P, 3));
  o.setAttribute('normal', new T.BufferAttribute(N, 3));
  return o;
}

// Merge the plain meshes of a group that share a material into one mesh each (fewer draw calls).
// Meshes that are clickable, animated or already named are left alone.
export function mergeStatic(group, keep = () => false) {
  const by = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh || m.children.length || m.userData.act || m.name || keep(m)) continue;
    if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m);
  }
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    let total = 0; const parts = [];
    for (const m of list) {
      m.updateMatrix(); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(m.matrix); parts.push(g); total += g.attributes.position.count;
      group.remove(m); m.geometry.dispose();
    }
    const P = new Float32Array(total * 3), N = new Float32Array(total * 3); let k = 0;
    for (const g of parts) { P.set(g.attributes.position.array, k); N.set(g.attributes.normal.array, k); k += g.attributes.position.array.length; g.dispose(); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3));
    const m = new T.Mesh(g, mat); m.castShadow = list.some(x => x.castShadow); m.receiveShadow = list.some(x => x.receiveShadow);
    group.add(m);
  }
}

// Compile the shader variants a scene will need later (for example with a light switched on),
// while the browser is idle, so the first toggle doesn't stutter.
export function warm(R, S, cam, variants) {
  const go = () => { for (const v of variants) { v(true); R.compile(S, cam); v(false); } R.compile(S, cam); };
  (self.requestIdleCallback || (f => setTimeout(f, 300)))(go, { timeout: 2000 });
}
