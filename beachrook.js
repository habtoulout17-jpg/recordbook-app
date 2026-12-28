/* BKTeach beach Rook, version 2 (28 Dec 2026). There is ONE Rook, in his suit. At the top of the homepage he flies out of his corner into the beach
   scene and lives there in real 3D; when the visitor scrolls down (or taps him, or he has to speak) he flies out of the scene, back to his place, and goes down with them. */
;(function () {
  if (window.BKBeachRook) return; window.BKBeachRook = 1;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/', CAM = 4, TALL = 1.7, TOWER = 0.838;
  var R = window.BKBeachRookState = { st: 0, err: '', act: null };
  function wants() { if (window.__beachRookTest) return true; try { var o = JSON.parse(localStorage.getItem('bkteach-ball') || '{}'); return o.skin === 'cmdbix' && o.rookWho !== 'nova'; } catch (e) { return false; } }
  function sky() { var S = window.BKSky7; return S && S.BE && S.V && S.gc ? S : null; }
  function box() { var S = sky(); return S && S.gc.parentNode && /bk-scene/.test(S.gc.parentNode.className) ? S.gc.parentNode : null; }

  var T, G, tilt, visor, jets = [], renderer, scene, camera, root, mixer, clips = {}, cur = '', act, hips, bones = {}, hemi, sun, shadow, rings = [], clipPlane, canvas, V = {};
  function gunzip(b64) {
    var bin = atob(b64.replace(/\s+/g, '')), a = new Uint8Array(bin.length); for (var i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
    if (a[0] !== 31 || a[1] !== 139) return Promise.resolve(a.buffer);
    return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  var pages = {};
  function page(id) { return pages[id] || (pages[id] = fetch('/feeds/pages/default/' + id + '?alt=json&rk=7').then(function (r) { return r.json(); }).then(function (j) { return j.entry.content.$t; })); }
  function part(id, name) {
    return page(id).then(function (t) {
      var m = t.match(new RegExp('data-bkt-rook-' + name + '[^>]*>([A-Za-z0-9+/=\\s]+)<'));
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
      return Promise.all([part('716908922276190719', 'core'), part('716908922276190719', 'suit')]);
    }).then(function (g) {
      build(g[0], g[1]); pages = {}; R.st = 2;
      part('7644273761905080610', 'more').then(function (x) { addClips(x.animations); R.more = 1; }).catch(function (e) { R.err = String(e); });
    }).catch(function (e) { R.st = -1; R.err = String(e); });
  }
  function build(g, suit) {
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
    dress(body, suit.scene);
    play('idle'); mixer.update(0.05); body.updateMatrixWorld(true);
    var head = bones.HeadTop_End.getWorldPosition(new T.Vector3()).y, foot = Math.min(bones.LeftToe_End.getWorldPosition(new T.Vector3()).y, bones.RightToe_End.getWorldPosition(new T.Vector3()).y);
    var k = TALL / (head - foot); body.scale.multiplyScalar(k); body.position.y = -foot * k;
    root = new T.Group(); root.rotation.order = 'YXZ'; root.add(body); tilt = new T.Group(); tilt.add(root); scene.add(tilt); V.body = body;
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
  /* his white and gold suit, worn on the same skeleton */
  function dress(body, suit) {
    var home = null; body.traverse(function (n) { if (n.isSkinnedMesh && !home) home = n; });
    var list = []; suit.traverse(function (n) { if (n.isSkinnedMesh) list.push(n); });
    list.forEach(function (m) {
      var bs = m.skeleton.bones.map(function (b) { return bones[b.name.replace(/^mixamorig:?/, '')]; });
      if (bs.some(function (b) { return !b; })) return;
      var mt = m.material; mt.clippingPlanes = [clipPlane]; if (mt.metalness > 0.35) mt.metalness = 0.35;
      var w = new T.SkinnedMesh(m.geometry, mt); w.frustumCulled = false; w.bind(new T.Skeleton(bs, m.skeleton.boneInverses), m.bindMatrix); home.parent.add(w);
      if (mt.name === 'rp_visor') visor = w;
      if (/^rp_flame/.test(mt.name)) jets.push(w);
    });
  }
  /* his face: two glowing eyes and a small smile on the front of the visor */
  function eyes() {
    scene.updateMatrixWorld(true); if (!visor) return; visor.computeBoundingBox(); visor.computeBoundingSphere();
    var b = new T.Box3(), p = new T.Vector3(), n = visor.geometry.attributes.position.count; for (var i = 0; i < n; i++) b.expandByPoint(visor.getVertexPosition(i, p).applyMatrix4(visor.matrixWorld));
    var c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), ray = new T.Raycaster(), mat = new T.MeshBasicMaterial({ color: 0x7fe9ff, clippingPlanes: [clipPlane] });
    function put(dx, dy, geo, sx, sy, sz) {
      ray.set(new T.Vector3(c.x + dx * z.x, c.y + dy * z.y, c.z + 3), new T.Vector3(0, 0, -1)); var h = ray.intersectObject(visor, false)[0], e = new T.Mesh(geo, mat);
      e.scale.set(sx, sy, sz); e.position.set(c.x + dx * z.x, c.y + dy * z.y, (h ? h.point.z : b.max.z) + 0.004); scene.add(e); e.updateMatrixWorld(true); bones.Head.attach(e);
    }
    var ball = new T.SphereGeometry(1, 16, 10), k = z.x * 0.055;
    put(-0.19, 0.02, ball, k, k, k * 0.5); put(0.19, 0.02, ball, k, k, k * 0.5);
    put(0, -0.1, new T.TorusGeometry(1, 0.16, 6, 16, Math.PI * 0.8).rotateZ(Math.PI * 1.1), k * 1.2, k * 0.9, k);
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
  var P = { x: 0, y: 0, z: -14 }, head = 0, queue = [], step = null, stepT = 0, homeUntil = 0, lastRip = 0;
  function walkTo(g, run) { return { k: 'go', to: g, run: run }; }
  function flyTo(g, o) { o = o || {}; o.k = 'fly'; o.to = g; return o; }
  function doClip(name, dur, face) { return { k: 'clip', name: name, dur: dur, face: face }; }
  function plan(what, point) {
    var s = point || spot('sand');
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
    jets.forEach(function (j) { j.visible = !!flying; });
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

  /* while he is in the scene his corner is empty: there is only one Rook */
  var css = document.createElement('style');
  css.textContent = '#bkv-fab canvas{transition:opacity .2s}#bkv-fab.bk-beach-out,#bkv-fab.bk-beach-out *{pointer-events:none!important}#bkv-fab.bk-beach-out canvas,body.bk-rook-out #bkv-shadow{opacity:0!important}';
  document.head.appendChild(css);
  function fab() { return document.getElementById('bkv-fab'); }
  function corner(empty) { var f = fab(); if (f && f.classList.contains('bk-beach-out') !== empty) f.classList.toggle('bk-beach-out', empty); document.body.classList.toggle('bk-rook-out', empty); }
  function shown() { /* how much of the scene is on the screen, 0 to 1 */
    var b = box(); if (!b || document.hidden || document.fullscreenElement) return 0;
    var r = b.getBoundingClientRect(); return r.width > 0 ? Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / Math.min(r.height, innerHeight) : 0;
  }
  function busy() { /* he is speaking or his toolbox is open */
    var b = document.getElementById('rook-bubble'), p = document.getElementById('bkt-panel') || document.getElementById('bkv-panel');
    if (b && b.classList.contains('on')) return true;
    return !!(p && p.offsetWidth && getComputedStyle(p).visibility !== 'hidden' && getComputedStyle(p).opacity > 0.1);
  }
  /* where = 'home' (his corner), 'travel', or 'scene' ; u: 0 = corner, 1 = scene */
  var where = 'home', u = 0, dir = 0, fade = 0, calm = 0, after = null, last = 0, raf = 0, lightN = 0, FY = 1.54;
  function place(inScene) {
    if (inScene) { canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;'; V.W = 0; }
    else { document.body.appendChild(canvas); canvas.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483644;pointer-events:none;'; V.W = 0; }
  }
  function goHome(then) { if (then) after = then; if (where === 'scene') { place(false); where = 'travel'; u = 1; dir = -1; wake(); } else if (where === 'travel') dir = -1; }
  function goScene() {
    if (!fit()) return; var g = spot('sand'); P.x = g.x; P.y = 0; P.z = g.z; V.W = 0; place(false); where = 'travel'; u = 0; dir = 1; fade = 0; corner(true); wake();
  }
  function drop() { where = 'home'; dir = 0; u = 0; corner(false); if (canvas) canvas.style.display = 'none'; var f = after; after = null; if (f) f(); }
  function wake() { canvas.style.display = ''; last = performance.now() / 1000; lightN = 0; if (!raf) raf = requestAnimationFrame(frame); }

  /* flying between the page and the scene: one picture over everything, from his exact corner size to his exact size in the scene */
  function travel(dt, now) {
    var b = box(), S = sky(), f = fab(); if (!b || !S || !f) { drop(); return; }
    var W = innerWidth, H = innerHeight, dp = Math.min(1.5, window.devicePixelRatio || 1);
    if (V.tw !== W || V.th !== H || V.W !== -1) { renderer.setPixelRatio(dp); renderer.setSize(W, H, false); V.tw = W; V.th = H; V.W = -1; V.dp = 0; }
    var far = Math.max(0, -b.getBoundingClientRect().bottom) / H; if (R.hold != null) u = R.hold; else u += dir * dt / 1.35; if (dir < 0 && far > 0.2) u = Math.min(u, 0.8);
    u = Math.max(0, Math.min(1, u));
    var g = S.gc.getBoundingClientRect(), v = S.V, D = -P.z, fy = FY * g.height / v[3];
    var ax = g.left + g.width * (1 - (1.17 - P.x * FY / D - v[0]) / v[1]), ay = g.top + ((0.46 + (CAM - P.y) * FY / D) - v[2]) / v[3] * g.height, ah = TALL * fy / D;
    var r = f.getBoundingClientRect(), size = 1; try { size = Math.max(0.4, Math.min(3, (JSON.parse(localStorage.getItem('bkteach-ball') || '{}').rookSize || 100) / 100)); } catch (e) {}
    var bx = r.left + r.width / 2, by = r.bottom + 2, bh = 122 * size, e = u * u * (3 - 2 * u), hop = Math.sin(Math.PI * u);
    var sx = bx + (ax - bx) * e, sy = by + (ay - by) * e - hop * Math.min(110, H * 0.14), h = Math.exp(Math.log(bh) + (Math.log(ah) - Math.log(bh)) * e);
    sy = Math.max(sy, Math.min(h * 1.05, by));
    var dx = (ax - bx) * dir, face = Math.atan2(dx, dir > 0 ? -260 : 260), want = u < 0.12 || (dir < 0 && u < 0.3) ? 0 : face;
    head += Math.atan2(Math.sin(want - head), Math.cos(want - head)) * Math.min(1, dt * 6);
    var fly = u > 0.03 && u < 0.97; play(fly ? 'jet' : 'idle');
    var n = 0.5, F = 1100, dist = TALL * F / h;
    camera.position.set(0, 0, 0); camera.projectionMatrix.makePerspective(-sx / F * n, (W - sx) / F * n, sy / F * n, -(H - sy) / F * n, n, 900); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    root.position.set(0, 0, 0); root.rotation.set(0.3 * hop, head, 0); root.visible = true; tilt.position.set(0, 0, -dist); tilt.rotation.x = 0.06 + (Math.atan2(CAM - P.y - 0.9, D) - 0.06) * e;
    clipPlane.constant = 1e4; shadow.visible = false; rings.forEach(function (q) { q.visible = false; });
    jets.forEach(function (j) { j.visible = fly; });
    root.updateMatrixWorld(true); tilt.updateMatrixWorld(true);
    flames.forEach(function (q, i) { q.s.visible = fly; q.bone.getWorldPosition(q.s.position); var k = 0.5 + 0.1 * Math.sin(now * 37 + i * 2); q.s.position.y -= 0.16; q.s.scale.set(k * 0.7, k, 1); });
    mixer.update(dt); fade = Math.min(1, fade + dt * 6); canvas.style.opacity = fade;
    renderer.clear(); renderer.render(scene, camera);
    if (dir > 0 && u >= 1) { camera.position.set(0, CAM, 0); tilt.position.set(0, 0, 0); tilt.rotation.x = 0; place(true); where = 'scene'; begin(R.met ? plan('walk') : [doClip('greet_01', 3.4, true)]); R.met = 1; }
    if (dir < 0 && u <= 0) { corner(false); dir = 0; where = 'land'; fade = 1; }
  }
  function frame(ms) {
    raf = 0; var now = ms / 1000; if (where === 'home') return;
    raf = requestAnimationFrame(frame);
    var dt = now - last; if (where === 'scene' && dt < 0.03) return; dt = Math.max(0.001, Math.min(dt, 0.1)); last = now;
    if (lightN-- <= 0) { light(); lightN = 30; }
    if (where === 'land') { fade -= dt * 5; canvas.style.opacity = Math.max(0, fade); if (fade <= 0) drop(); return; }
    if (where === 'scene') { look(); if (where === 'scene' && fit()) { think(dt, now); mixer.update(dt); renderer.clear(); renderer.render(scene, camera); } }
    else { if (dir > 0 && shown() < 0.7) dir = -1; travel(dt, now); }
  }
  function look() { if (shown() < 0.76 || busy()) goHome(); }
  function check() {
    if (document.hidden || document.fullscreenElement) { if (where !== 'home') drop(); return; }
    if (where !== 'home') { if (!wants()) goHome(); else if (where === 'scene' || where === 'travel') corner(true); return; }
    var ok = wants() && sky() && box() && fab() && shown() > 0.85 && !busy() && Date.now() > homeUntil;
    if (ok && R.st === 0) load();
    calm = ok && R.st === 2 ? calm + 1 : 0; if (calm >= 3) { calm = 0; goScene(); }
  }
  setInterval(check, 350);
  addEventListener('scroll', function () { if (where === 'scene') look(); }, { passive: true });
  document.addEventListener('pointerdown', function (ev) { if (ev.target.closest && ev.target.closest('#bkv-fab')) homeUntil = Date.now() + 25000; }, true);
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (where !== 'scene' || !t.closest || t.closest('a,button,input,select,textarea,label,[role=button],[onclick]') || !t.closest('.bk-home-hero,.bk-scene') || !fit()) return;
    var x = ev.clientX - V.br.left, y = ev.clientY - V.br.top; if (x < 0 || y < 0 || x > V.W || y > V.H) return;
    var p = uy(x, y), me = new T.Vector3(P.x, P.y + 0.9, P.z).project(camera), hp = TALL * FY * V.gh / V.v[3] / -P.z;
    if (Math.hypot((me.x + 1) / 2 * V.W - x, ((1 - me.y) / 2 * V.H - y) * 0.6) < Math.max(26, hp * 0.32)) { homeUntil = Date.now() + 25000; goHome(function () { var f = fab(); if (f) f.click(); }); return; }
    if (p[1] < 0.47 && p[1] > 0.1 && Math.abs(p[0] - TOWER) < 0.22) { begin(plan('mosque')); return; }
    if (p[1] < 0.5) return;
    var g = ground(x, y); g.y = 0;
    if (P.y > 2 || -P.z > 40) begin([flyTo(g, { land: true }), doClip('standing_relax', 4, true)]);
    else begin(shore(g.x, g.z) < -2.2 ? [walkTo(g, true), doClip('swim', 3)] : [walkTo(g, true), doClip('standing_relax', 4, true)]);
  }, true);
  window.BKBeachRookDo = function (w) { if (where === 'scene') begin(plan(w)); };
  R.info = function () { return { st: R.st, where: where, u: Math.round(u * 100) / 100, err: R.err, clip: cur, p: [P.x, P.y, P.z].map(function (n) { return Math.round(n * 10) / 10; }), shown: Math.round(shown() * 100) / 100, busy: busy(), more: R.more, suit: !!visor }; };
})();
