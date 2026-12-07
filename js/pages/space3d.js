/* 3D 字雨太空戰（Three.js）：中文字乘著隕石從太空深處飛過來，用倉頡打出那個字，飛船就發射雷射把它擊落。
 * 遊戲裡的中文輸入用的就是本系統的 CangjieIME（也是「遊戲輸入工具包」給 3D 遊戲用的同一套）。 */
import * as THREE from '../../vendor/three/three.module.min.js';

const CJ = window.CJ;

export function startSpace(box, opt) {
  const o = Object.assign({ level: 'easy', hints: true, onEnd: null, onScore: null }, opt);
  const POOL = {
    easy: CJ.freq.slice(0, 1500).filter((c) => CJ.code(c).length <= 2 && CJ.position(c) === 0),
    normal: CJ.freq.slice(0, 400).filter((c) => CJ.position(c) === 0),
    hard: CJ.freq.slice(0, 1500).filter((c) => CJ.position(c) === 0),
  }[o.level];

  // ---------------------------------------------------------------- 場景
  const W = () => box.clientWidth, H = () => box.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W(), H());
  box.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050a1c);
  scene.fog = new THREE.Fog(0x050a1c, 90, 220);
  const camera = new THREE.PerspectiveCamera(60, W() / H(), 0.1, 400);
  camera.position.set(0, 4.2, 13);
  camera.lookAt(0, 1.2, -20);
  scene.add(new THREE.AmbientLight(0x8899ff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3);
  sun.position.set(6, 10, 8);
  scene.add(sun);

  // 星空（往鏡頭流動，有前進感）
  const starGeo = new THREE.BufferGeometry();
  const N = 1400, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 160; pos[i * 3 + 1] = (Math.random() - 0.5) * 100; pos[i * 3 + 2] = -Math.random() * 300; }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.35 }));
  scene.add(stars);
  // 遠方的行星
  const planet = new THREE.Mesh(new THREE.SphereGeometry(18, 40, 30), new THREE.MeshStandardMaterial({ color: 0x3b6fd8, roughness: 0.8, emissive: 0x0a1a40 }));
  planet.position.set(-45, 18, -170);
  scene.add(planet);

  // 飛船
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xe8eef8, metalness: 0.4, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.6, 8), hullMat);
  body.rotation.x = -Math.PI / 2;
  ship.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.9), new THREE.MeshStandardMaterial({ color: 0x2f6fe4, metalness: 0.3, roughness: 0.4 }));
  wing.position.z = 0.5;
  ship.add(wing);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: 0x66ccff }));
  glow.position.z = 1.35;
  ship.add(glow);
  ship.position.set(0, 2.2, 6);
  scene.add(ship);

  // ---------------------------------------------------------------- 字（隕石＋文字看板）
  const rockGeo = new THREE.IcosahedronGeometry(1.1, 0);
  const enemies = [];
  function charTexture(ch, code, lock) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = lock ? 'rgba(255,214,77,0.95)' : 'rgba(255,255,255,0.92)';
    g.beginPath(); g.arc(128, 112, 92, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8; g.strokeStyle = lock ? '#f59e0b' : '#5b8def'; g.stroke();
    g.fillStyle = '#10213f';
    g.font = 'bold 120px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, 128, 118);
    if (o.hints) {
      g.font = 'bold 34px "Microsoft JhengHei","PingFang TC",sans-serif';
      g.fillStyle = '#ffe36e';
      g.fillText(CJ.names(code), 128, 232);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function spawn() {
    const ch = POOL[Math.floor(Math.random() * POOL.length)];
    if (enemies.some((e) => e.ch === ch)) return;
    const code = CJ.code(ch);
    const grp = new THREE.Group();
    const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.07 + Math.random() * 0.05, 0.35, 0.35 + Math.random() * 0.15), flatShading: true, roughness: 0.9 }));
    grp.add(rock);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: charTexture(ch, code, false), depthTest: false, transparent: true }));
    sp.scale.set(5, 5, 1);
    sp.position.y = 2.6;
    sp.renderOrder = 10;
    grp.add(sp);
    grp.position.set((Math.random() - 0.5) * 20, Math.random() * 6 + 0.5, -110);
    scene.add(grp);
    enemies.push({ ch, code, grp, rock, sp, lock: false, spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.02) });
  }

  // 雷射與爆炸
  const fx = [];
  function laser(to) {
    const geo = new THREE.BufferGeometry().setFromPoints([ship.position.clone().add(new THREE.Vector3(0, 0, -1.2)), to.clone()]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x7df9ff }));
    scene.add(line);
    fx.push({ obj: line, life: 0.18 });
  }
  function boom(p, color = 0xffb347) {
    const n = 60, g = new THREE.BufferGeometry(), arr = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { arr.set([p.x, p.y, p.z], i * 3); vel.push(new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(18)); }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.5, transparent: true }));
    scene.add(pts);
    fx.push({ obj: pts, life: 0.8, vel });
  }

  // ---------------------------------------------------------------- HUD 與輸入
  const hud = document.createElement('div');
  hud.className = 'g-hud';
  box.appendChild(hud);
  const imeBar = document.createElement('div');
  imeBar.className = 'g-ime';
  box.appendChild(imeBar);
  const st = { score: 0, lives: 5, hit: 0, miss: 0, combo: 0, t0: performance.now(), over: false, paused: false, wave: 1 };
  const chars = {};
  const ime = new window.CangjieIME({
    follow: false,
    onCommit: (t) => fire(t),
    onChange: (s) => { drawIme(s); lockTargets(s.code); },
    onSystemIme: () => window.UI.toast('請先把電腦輸入法切到英數（按 Shift），遊戲會自己變成倉頡', 'err'),
  });
  function drawIme(s) {
    imeBar.innerHTML = '<span class="code">' + (s.code ? '<b>' + s.names + '</b> ' + s.code.toUpperCase() : '<i>打字根擊落中文字！</i>') + '</span>' +
      s.cands.map((c, i) => '<span class="cand"><small>' + (i + 1) + '</small>' + c + '</span>').join('');
  }
  function lockTargets(code) {
    for (const e of enemies) {
      const lock = !!code && e.code.startsWith(code);
      if (lock !== e.lock) { e.lock = lock; e.sp.material.map.dispose(); e.sp.material.map = charTexture(e.ch, e.code, lock); e.sp.material.needsUpdate = true; }
    }
  }
  function fire(text) {
    for (const ch of Array.from(text)) {
      const list = enemies.filter((e) => e.ch === ch).sort((a, b) => b.grp.position.z - a.grp.position.z);
      const s = chars[ch] || (chars[ch] = [0, 0]);
      if (!list.length) { st.miss++; st.combo = 0; flash('#ff5470'); continue; }
      const e = list[0];
      s[0]++;
      st.hit++; st.combo++;
      st.score += 100 + Math.max(0, Math.round(e.grp.position.z + 110)) + st.combo * 10;
      laser(e.grp.position);
      boom(e.grp.position);
      remove(e);
    }
    drawHud();
  }
  function remove(e) {
    scene.remove(e.grp);
    e.sp.material.map.dispose(); e.sp.material.dispose(); e.rock.material.dispose();
    enemies.splice(enemies.indexOf(e), 1);
  }
  function flash(color) {
    box.style.boxShadow = 'inset 0 0 60px ' + color;
    setTimeout(() => (box.style.boxShadow = ''), 180);
  }
  function drawHud() {
    hud.innerHTML = '<span>🏆 ' + st.score + '</span><span>❤️ ' + '♥'.repeat(Math.max(0, st.lives)) + '</span><span>第 ' + st.wave + ' 波</span><span>連擊 ' + st.combo + '</span>' +
      '<span class="g-help">Esc 暫停　空白／數字 選字</span>';
  }
  const onKey = (e) => {
    if (st.over) return;
    if (e.type === 'keydown' && e.key === 'Escape' && !ime.code) { togglePause(); e.preventDefault(); return; }
    if (st.paused) return;
    if (ime.key(e)) e.preventDefault();
  };
  box.tabIndex = 0;
  box.addEventListener('keydown', onKey);
  box.addEventListener('keyup', onKey);
  box.addEventListener('pointerdown', () => box.focus());
  setTimeout(() => box.focus(), 50);

  let pauseEl = null;
  function togglePause() {
    st.paused = !st.paused;
    if (st.paused) {
      pauseEl = document.createElement('div');
      pauseEl.className = 'g-over';
      pauseEl.innerHTML = '<h2>暫停中</h2><p>按 Esc 或點這裡繼續</p>';
      pauseEl.onclick = togglePause;
      box.appendChild(pauseEl);
    } else if (pauseEl) { pauseEl.remove(); pauseEl = null; box.focus(); }
  }

  // ---------------------------------------------------------------- 遊戲迴圈
  let last = performance.now(), spawnT = 0, raf = 0, elapsed = 0;
  const speedBase = { easy: 9, normal: 12, hard: 15 }[o.level];
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!st.paused && !st.over) {
      elapsed += dt;
      st.wave = 1 + Math.floor(elapsed / 30);
      const speed = speedBase + st.wave * 1.6;
      spawnT -= dt;
      const maxOn = Math.min(8, 2 + st.wave);
      if (spawnT <= 0 && enemies.length < maxOn) { spawn(); spawnT = Math.max(0.9, 3.2 - st.wave * 0.25); }
      for (const e of enemies.slice()) {
        e.grp.position.z += speed * dt;
        e.rock.rotation.x += e.spin.x; e.rock.rotation.y += e.spin.y;
        if (e.grp.position.z > 8) {
          boom(e.grp.position, 0xff4040);
          const s = chars[e.ch] || (chars[e.ch] = [0, 0]);
          s[1]++;
          remove(e);
          st.lives--; st.combo = 0;
          flash('#ff2a2a');
          drawHud();
          if (st.lives <= 0) end();
        }
      }
      const p = starGeo.attributes.position;
      for (let i = 0; i < N; i++) { let z = p.getZ(i) + speed * 2.2 * dt; if (z > 12) z -= 300; p.setZ(i, z); }
      p.needsUpdate = true;
      ship.position.x += (Math.sin(now / 900) * 0.6 - ship.position.x) * 0.05;
      ship.rotation.z = Math.sin(now / 700) * 0.12;
      glow.scale.setScalar(1 + Math.sin(now / 80) * 0.15);
      planet.rotation.y += dt * 0.05;
    }
    for (const f of fx.slice()) {
      f.life -= dt;
      if (f.vel) {
        const a = f.obj.geometry.attributes.position;
        for (let i = 0; i < f.vel.length; i++) a.setXYZ(i, a.getX(i) + f.vel[i].x * dt, a.getY(i) + f.vel[i].y * dt, a.getZ(i) + f.vel[i].z * dt);
        a.needsUpdate = true;
        f.obj.material.opacity = Math.max(0, f.life / 0.8);
      }
      if (f.life <= 0) { scene.remove(f.obj); f.obj.geometry.dispose(); f.obj.material.dispose(); fx.splice(fx.indexOf(f), 1); }
    }
    renderer.render(scene, camera);
  }
  function end() {
    st.over = true;
    const secs = (performance.now() - st.t0) / 1000;
    const r = { score: st.score, correct: st.hit, wrong: st.miss, seconds: Math.round(secs), cpm: +(st.hit / Math.max(1, secs) * 60).toFixed(1),
      accuracy: st.hit + st.miss ? +(100 * st.hit / (st.hit + st.miss)).toFixed(1) : 0, chars, total: st.hit + st.miss, wave: st.wave };
    if (o.onEnd) o.onEnd(r);
  }
  const onResize = () => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); };
  window.addEventListener('resize', onResize);
  const ro = new ResizeObserver(onResize);
  ro.observe(box);
  drawHud(); drawIme(ime.state);
  raf = requestAnimationFrame(loop);

  return {
    ime, enemies, st,
    press: (k) => { if (!st.paused && !st.over) ime.press(k); },
    stop: () => end(),
    pause: () => { if (!st.paused && !st.over) togglePause(); },
    get running() { return !st.paused && !st.over; },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
      box.removeEventListener('keydown', onKey);
      box.removeEventListener('keyup', onKey);
      renderer.dispose();
      box.innerHTML = '';
    },
  };
}
