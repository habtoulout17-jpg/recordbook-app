/* BKTeach beach Rook (27 Dec 2026). When the visitor's BIX is Rook, he leaves his corner and lives in the beach scene in real 3D:
   walks on the sand, swims, flies to the mosque (getting small) and comes back. Tap sand, sea or mosque to send him; tap his corner to call him home. */
;(function () {
  if (window.BKBeachRook) return; window.BKBeachRook = 1;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/', CAM = 4, TALL = 1.7, TOWER = 0.838;
  var R = window.BKBeachRookState = { st: 0, err: '', act: null };
  function wants() { if (window.__beachRookTest) return true; try { var o = JSON.parse(localStorage.getItem('bkteach-ball') || '{}'); return o.skin === 'cmdbix' && o.rookWho !== 'nova'; } catch (e) { return false; } }
  function sky() { var S = window.BKSky7; return S && S.BE && S.V && S.gc ? S : null; }
  function box() { var S = sky(); return S && S.gc.parentNode && /bk-scene/.test(S.gc.parentNode.className) ? S.gc.parentNode : null; }

  var T, G, renderer, scene, camera, root, mixer, clips = {}, cur = '', act, hips, bones = {}, hemi, sun, shadow, rings = [], clipPlane, canvas, V = {};
  function gunzip(b64) {
    var bin = atob(b64.replace(/\s+/g, '')), a = new Uint8Array(bin.length); for (var i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
    if (a[0] !== 31 || a[1] !== 139) return Promise.resolve(a.buffer);
    return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  function part(id, name) {
    return fetch('/feeds/pages/default/' + id + '?alt=json&rk=7').then(function (r) { return r.json(); }).then(function (j) {
      var m = j.entry.content.$t.match(new RegExp('data-bkt-rook-' + name + '[^>]*>([A-Za-z0-9+/=\\s]+)<'));
      if (!m) throw new Error('no rook ' + name);
      return gunzip(m[1]);
    }).then(function (buf) { return new Promise(function (ok, no) { new G().parse(buf, '', ok, no); }); });
  }
  function addClips(list) {
    list.forEach(function (c) {
      c.tracks.forEach(function (tr) {
        if (!/Hips\.position$/.test(tr.name)) return;
        var v = tr.values; for (var i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
      });
      clips[c.name] = c;
    });
  }
  function load() {
    R.st = 1;
    return Promise.all([import(CDN + '+esm'), import(CDN + 'examples/jsm/loaders/GLTFLoader.js/+esm')]).then(function (m) {
      T = m[0]; G = m[1].GLTFLoader;
      return part('716908922276190719', 'core');
    }).then(function (g) {
      build(g); R.st = 2;
      part('7644273761905080610', 'more').then(function (x) { addClips(x.animations); R.more = 1; }).catch(function (e) { R.err = String(e); });
    }).catch(function (e) { R.st = -1; R.err = String(e); });
  }
  function build(g) {
    canvas = document.createElement('canvas'); canvas.id = 'bk-beach-rook';
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;';
    renderer = new T.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setClearColor(0, 0); renderer.localClippingEnabled = true; renderer.autoClear = false;
    scene = new T.Scene(); camera = new T.PerspectiveCamera(); camera.position.set(0, CAM, 0);
    hemi = new T.HemisphereLight(0xcfe6ff, 0xb99a6c, 2.4); sun = new T.DirectionalLight(0xfff2da, 2.2); sun.position.set(-4, 7, 3); scene.add(hemi, sun);
    var body = g.scene; addClips(g.animations); mixer = new T.AnimationMixer(body);
    clipPlane = new T.Plane(new T.Vector3(0, 1, 0), 100);
    body.traverse(function (n) {
      if (n.isMesh) { n.frustumCulled = false; [].concat(n.material).forEach(function (mt) { mt.clippingPlanes = [clipPlane]; if (mt.metalness > 0.35) mt.metalness = 0.35; }); }
      if (n.isBone) bones[n.name.replace(/^mixamorig:?/, '')] = n;
    });
    play('idle'); mixer.update(0.05); body.updateMatrixWorld(true);
    var head = bones.HeadTop_End.getWorldPosition(new T.Vector3()).y, foot = Math.min(bones.LeftToe_End.getWorldPosition(new T.Vector3()).y, bones.RightToe_End.getWorldPosition(new T.Vector3()).y);
    var k = TALL / (head - foot); body.scale.multiplyScalar(k); body.position.y = -foot * k;
    root = new T.Group(); root.rotation.order = 'YXZ'; root.add(body); scene.add(root); V.body = body;
    var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(10,16,26,.55)'); gr.addColorStop(1, 'rgba(10,16,26,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    shadow = new T.Mesh(new T.PlaneGeometry(1.5, 1.1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    eyes();
    var f = document.createElement('canvas'); f.width = f.height = 64; var y = f.getContext('2d'), fg = y.createRadialGradient(32, 32, 1, 32, 32, 31);
    fg.addColorStop(0, 'rgba(255,255,255,1)'); fg.addColorStop(0.3, 'rgba(130,215,255,.9)'); fg.addColorStop(1, 'rgba(40,120,255,0)'); y.fillStyle = fg; y.fillRect(0, 0, 64, 64);
    var ft = new T.CanvasTexture(f);
    ['LeftFoot', 'RightFoot'].forEach(function (n) { var sp = new T.Sprite(new T.SpriteMaterial({ map: ft, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sp.visible = false; scene.add(sp); flames.push({ s: sp, bone: bones[n] }); });
    for (var i = 0; i < 10; i++) {
      var r = new T.Mesh(new T.RingGeometry(0.86, 1, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0 }));
      r.rotation.x = -Math.PI / 2; r.visible = false; r.t = 9; scene.add(r); rings.push(r);
    }
  }
  /* his glowing eyes: two small lights set on the front of his visor */
  function eyes() {
    scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    var h = bones.Head.getWorldPosition(new T.Vector3()), top = bones.HeadTop_End.getWorldPosition(new T.Vector3()), ray = new T.Raycaster(), y = h.y + (top.y - h.y) * 0.46, w = (top.y - h.y) * 0.17;
    V.body.traverse(function (n) { if (n.isSkinnedMesh) { n.computeBoundingSphere(); n.computeBoundingBox(); } });
    [-1, 1].forEach(function (side) {
      ray.set(new T.Vector3(h.x + side * w, y, h.z + 3), new T.Vector3(0, 0, -1));
      var hit = ray.intersectObject(V.body, true)[0]; if (!hit) return;
      var eye = new T.Mesh(new T.SphereGeometry(1, 16, 10), new T.MeshBasicMaterial({ color: 0x8ff3ff, clippingPlanes: [clipPlane] }));
      eye.scale.set(w * 0.42, w * 0.55, w * 0.16); eye.position.copy(hit.point); scene.add(eye); eye.updateMatrixWorld(true); bones.Head.attach(eye);
    });
  }
  var flames = [];
  function play(name) {
    if (!clips[name]) name = 'idle';
    if (name === cur) return; var a = mixer.clipAction(clips[name]); a.reset().setEffectiveWeight(1).play();
    if (act) a.crossFadeFrom(act, 0.3, false); act = a; cur = name;
  }
  function ripple(x, z, size) {
    for (var i = 0; i < rings.length; i++) if (rings[i].t > 1.8) { var r = rings[i]; r.t = 0; r.s = size; r.position.set(x, 0.03, z); r.visible = true; return; }
  }

  /* the scene's own geometry, so that he stands exactly on its sand and water */
  function fit() {
    var S = sky(), b = box(); if (!S || !b) return false;
    if (canvas.parentNode !== b) b.insertBefore(canvas, S.gc.nextSibling);
    var br = b.getBoundingClientRect(), gr = S.gc.getBoundingClientRect(), W = br.width, H = br.height, v = S.V;
    if (!W || !H) return false;
    var dp = Math.min(1.5, window.devicePixelRatio || 1);
    if (V.W !== W || V.H !== H || V.dp !== dp) { renderer.setPixelRatio(dp); renderer.setSize(W, H, false); V.dp = dp; }
    V.W = W; V.H = H; V.gw = gr.width; V.gh = gr.height; V.ox = gr.left - br.left; V.oy = gr.top - br.top; V.v = v; V.BE = S.BE; V.br = br;
    var fx = 1.54 * V.gw / v[1], fy = 1.54 * V.gh / v[3], cx = V.ox + V.gw * (1 - (1.17 - v[0]) / v[1]), cy = V.oy + (0.46 - v[2]) / v[3] * V.gh, n = 0.5;
    camera.projectionMatrix.makePerspective(-cx / fx * n, (W - cx) / fx * n, cy / fy * n, -(H - cy) / fy * n, n, 900);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return true;
  }
  function uy(px, py) { var v = V.v; return [v[0] + (1 - (px - V.ox) / V.gw) * v[1], v[2] + (py - V.oy) / V.gh * v[3]]; }
  /* screen point -> place on the ground or water (x, z in metres) */
  function ground(px, py) { var p = uy(px, py), Y = CAM * 1.54 / Math.max(p[1] - 0.46, 0.02); return { x: (1.17 - p[0]) / 1.54 * Y, z: -Y }; }
  /* screen point at a chosen distance -> place in the air */
  function air(px, py, Y) { var p = uy(px, py); return { x: (1.17 - p[0]) / 1.54 * Y, y: CAM - (p[1] - 0.46) * Y / 1.54, z: -Y }; }
  function shore(x, z) {
    var B = V.BE, Y = -z, dx = x - B[0], dy = Y - B[1], al = dx * -B[3] + dy * B[2];
    return dx * B[2] + dy * B[3] + 0.55 * Math.sin(al * 0.21 + 0.4) + 0.22 * Math.sin(al * 0.57 + 2.1);
  }
  function spot(kind) {
    var best = null, ph = V.W < 700;
    for (var i = 0; i < 60; i++) {
      var sand = kind === 'sand', px = V.W * (sand ? (ph ? 0.62 + Math.random() * 0.1 : 0.9 + Math.random() * 0.07) : (ph ? 0.12 : 0.48) + Math.random() * (ph ? 0.6 : 0.34)), py = V.H * (sand ? (ph ? 0.95 : 0.8) + Math.random() * (ph ? 0.03 : 0.1) : 0.76 + Math.random() * 0.18);
      var g = ground(px, py), s = shore(g.x, g.z); g.y = 0;
      if (sand ? s > 1.1 : s < -3) return g;
      if (!best || (sand ? s > best.s : s < best.s)) { best = g; best.s = s; }
    }
    return best;
  }

  /* what he does: a list of steps, each {kind, ...} */
  var P = { x: 0, y: 0, z: -14 }, head = 0, queue = [], step = null, stepT = 0, out = false, homeUntil = 0, lastRip = 0;
  function walkTo(g, run) { return { k: 'go', to: g, run: run }; }
  function flyTo(g, o) { o = o || {}; o.k = 'fly'; o.to = g; return o; }
  function doClip(name, dur, face) { return { k: 'clip', name: name, dur: dur, face: face }; }
  function plan(what, point) {
    var s = point || spot('sand');
    if (what === 'enter') return [flyTo(air(V.W * 1.06, V.H * 0.45, 16), { snap: true }), flyTo(spot('sand'), { land: true }), doClip('greet_01', 3.4, true)];
    if (what === 'walk') return [walkTo(s), doClip(Math.random() < 0.5 ? 'look_around' : 'standing_relax', 4)];
    if (what === 'swim') return [walkTo(point || spot('water')), doClip('swim', 3), walkTo(spot('water')), walkTo(spot('sand')), doClip('standing_relax', 2.5, true)];
    if (what === 'mosque') {
      var top = V.gh * (0.19 - V.v[2]) / V.v[3] + V.oy, tx = V.ox + V.gw * (1 - (TOWER - V.v[0]) / V.v[1]);
      return [flyTo(air(tx + V.gw * 0.035, top, 80), { dur: 4.2 }), { k: 'circle', c: air(tx, top, 80), r: (V.gw * 0.035 / V.gw) * V.v[1] * 80 / 1.54, dur: 7 }, flyTo(spot('sand'), { land: true, dur: 4.2 }), doClip('greet_01', 3.2, true)];
    }
    if (what === 'dance') return [doClip(Math.random() < 0.5 ? 'dance_05' : 'laugh_01', 4, true)];
    return [doClip('idle', 3)];
  }
  var cycle = ['walk', 'swim', 'walk', 'mosque', 'dance'], ci = 0;
  function begin(list) { queue = list; step = null; }
  function turnTo(dx, dz, dt) { var a = Math.atan2(dx, dz), d = Math.atan2(Math.sin(a - head), Math.cos(a - head)); head += d * Math.min(1, dt * 7); }
  function think(dt, now) {
    if (!step) {
      step = queue.shift(); stepT = 0;
      if (!step) { begin(plan(cycle[ci++ % cycle.length])); return; }
      step.from = { x: P.x, y: P.y, z: P.z };
      if (step.k === 'fly' && !step.dur) step.dur = 2.4;
    }
    stepT += dt; var wet = shore(P.x, P.z) < -0.9 && P.y < 0.6, pitch = 0, f = step.from;
    if (step.k === 'go') {
      var dx = step.to.x - P.x, dz = step.to.z - P.z, d = Math.hypot(dx, dz);
      var deep = shore(P.x, P.z) < -2.2, speed = deep ? 1.15 : step.run ? 3.4 : 1.45;
      play(deep ? 'swim' : step.run ? 'run' : 'walk'); turnTo(dx, dz, dt);
      var s = Math.min(d, speed * dt); if (d > 0.001) { P.x += dx / d * s; P.z += dz / d * s; }
      if (d < 0.15 || stepT > 25) step = null;
    } else if (step.k === 'fly') {
      if (step.snap) { P.x = step.to.x; P.y = step.to.y; P.z = step.to.z; step = null; return; }
      var u = Math.min(1, stepT / step.dur), e = u * u * (3 - 2 * u), to = step.to, lift = step.land ? 0 : 0;
      P.x = f.x + (to.x - f.x) * e; P.z = f.z + (to.z - f.z) * e; P.y = f.y + ((to.y || 0) - f.y) * e + Math.sin(Math.PI * u) * (1.4 + lift);
      play('jet'); turnTo(to.x - f.x, to.z - f.z, dt); pitch = 0.45 * Math.sin(Math.PI * u);
      if (u >= 1) { if (step.land && shore(P.x, P.z) < -1) ripple(P.x, P.z, 2); step = null; }
    } else if (step.k === 'circle') {
      var a = stepT / step.dur * Math.PI * 4, c = step.c, px = c.x + Math.cos(a) * step.r, pz = c.z + Math.sin(a) * step.r * 2.2;
      play('jet'); turnTo(px - P.x, pz - P.z, dt); P.x = px; P.z = pz; P.y = c.y + Math.sin(a * 0.5) * 1.5; pitch = 0.35;
      step.hide = pz < c.z && Math.abs(px - c.x) < step.r * 0.55;
      if (stepT >= step.dur) step = null;
    } else {
      play(step.name); if (step.face) turnTo(-P.x * 0.6, -P.z, dt);
      if (stepT >= step.dur) step = null;
    }
    var flying = step && (step.k === 'fly' || step.k === 'circle'), swim = cur === 'swim';
    /* wading and swimming: the sea hides what is under it */
    var depth = Math.max(0, Math.min(1, (-shore(P.x, P.z) - 0.3) / 2.2)), sink = flying || P.y > 0.3 ? 0 : swim ? 0.12 : depth * 0.75;
    clipPlane.constant = !flying && P.y < 0.5 && depth > 0.02 ? 0 : 100;
    root.position.set(P.x, P.y - sink, P.z); root.rotation.set(pitch, head, 0);
    root.visible = !(step && step.hide);
    flames.forEach(function (f, i) {
      f.s.visible = !!flying && root.visible; if (!f.s.visible) return;
      root.updateMatrixWorld(true); f.bone.getWorldPosition(f.s.position); var k = 0.62 + 0.12 * Math.sin(now * 37 + i * 2); f.s.position.y -= 0.18; f.s.scale.set(k * 0.7, k, 1);
    });
    shadow.visible = root.visible && shore(P.x, P.z) > -0.3 && -P.z < 40;
    shadow.position.set(P.x, 0.02, P.z); shadow.material.opacity = Math.max(0, 1 - P.y / 4);
    if (!flying && depth > 0.02 && now - lastRip > (cur === 'walk' || swim ? 0.32 : 0.9)) { lastRip = now; ripple(P.x, P.z, swim ? 1.5 : 0.9); }
    V.wet = wet;
    rings.forEach(function (r) { if (!r.visible) return; r.t += dt; var k = r.t / 1.8; if (k >= 1) { r.visible = false; return; } var sc = 0.25 + k * r.s; r.scale.set(sc, sc, 1); r.material.opacity = 0.55 * (1 - k); });
  }
  function light() {
    var el = document.querySelector('[data-sky]'), m = el ? el.getAttribute('data-sky') : 'day';
    var L = m === 'night' ? [0x9fb6f0, 0x46557c, 3.2, 0xcfe0ff, 2.4] : m === 'dusk' ? [0xffc9a0, 0x6b4a55, 1.4, 0xff9a4a, 2.4] : m === 'grey' ? [0xc9d4e0, 0x8a8478, 1.9, 0xdfe6ee, 0.9] : [0xcfe6ff, 0xb99a6c, 2.4, 0xfff2da, 2.8];
    hemi.color.setHex(L[0]); hemi.groundColor.setHex(L[1]); hemi.intensity = L[2]; sun.color.setHex(L[3]); sun.intensity = L[4];
  }

  /* his corner: while he is out, BIX shows a small dot there instead of a second Rook */
  var css = document.createElement('style');
  css.textContent = '#bkv-fab.bk-beach-out canvas{visibility:hidden!important}#bkv-fab.bk-beach-out::after{content:"";position:absolute;left:13px;top:13px;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8fd8ff,#2563c9 60%,#0d2149);box-shadow:0 0 0 2px #f5c968,0 4px 10px rgba(0,0,0,.35)}';
  document.head.appendChild(css);
  function setOut(v) { out = v; var f = document.getElementById('bkv-fab'); if (f) f.classList.toggle('bk-beach-out', v); if (!v && canvas) canvas.style.display = 'none'; else if (canvas) canvas.style.display = ''; }
  function seen() {
    var b = box(); if (!b || document.hidden || document.fullscreenElement) return false;
    var r = b.getBoundingClientRect(); return r.width > 0 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > Math.min(r.height, innerHeight) * 0.45;
  }
  var last = 0, raf = 0, lightN = 0;
  function frame(ms) {
    raf = 0; var now = ms / 1000;
    if (!out) return;
    raf = requestAnimationFrame(frame);
    var dt = now - last; if (dt < 0.03) return; dt = Math.min(dt, 0.1); last = now;
    if (!fit()) return;
    if (lightN-- <= 0) { light(); lightN = 30; }
    think(dt, now); mixer.update(dt);
    renderer.clear(); renderer.render(scene, camera);
  }
  function check() {
    var now = Date.now(), ok = wants() && sky() && box() && seen() && now > homeUntil;
    if (ok && R.st === 0) load();
    if (ok && R.st === 2) {
      if (!out) { fit(); setOut(true); if (!R.entered) { R.entered = 1; begin(plan('enter')); } last = performance.now() / 1000; lightN = 0; }
      else { var f = document.getElementById('bkv-fab'); if (f && !f.classList.contains('bk-beach-out')) f.classList.add('bk-beach-out'); }
      if (!raf) raf = requestAnimationFrame(frame);
    } else if (out) setOut(false);
  }
  setInterval(check, 700);
  addEventListener('scroll', function () { if (out && !seen()) setOut(false); }, { passive: true });
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest && t.closest('#bkv-fab')) { homeUntil = Date.now() + 90000; R.entered = 0; setOut(false); return; }
    if (!out || (t.closest && t.closest('a,button,input,select,textarea,label,[role=button],[onclick],#bkv-panel'))) return;
    if (!t.closest || !t.closest('.bk-home-hero,.bk-scene')) return;
    if (!fit()) return;
    var x = ev.clientX - V.br.left, y = ev.clientY - V.br.top; if (x < 0 || y < 0 || x > V.W || y > V.H) return;
    var p = uy(x, y), me = new T.Vector3(P.x, P.y + 1, P.z).project(camera);
    if (Math.hypot((me.x + 1) / 2 * V.W - x, (1 - me.y) / 2 * V.H - y) < 55) { begin(plan('dance')); return; }
    if (p[1] < 0.47 && p[1] > 0.1 && Math.abs(p[0] - TOWER) < 0.22) { begin(plan('mosque')); return; }
    if (p[1] < 0.5) return;
    var g = ground(x, y); g.y = 0;
    var up = P.y > 2 || -P.z > 40, go = shore(g.x, g.z) < -2.2 ? [walkTo(g, true), doClip('swim', 3)] : [walkTo(g, true), doClip('standing_relax', 4, true)];
    begin(up ? [flyTo(g, { land: true }), doClip('standing_relax', 4, true)] : go);
  }, true);
  window.BKBeachRookDo = R.do = function (w) { if (out) begin(plan(w)); };
  R.info = function () { return { st: R.st, out: out, err: R.err, clip: cur, p: [P.x, P.y, P.z].map(function (n) { return Math.round(n * 10) / 10; }), more: R.more }; };
})();
