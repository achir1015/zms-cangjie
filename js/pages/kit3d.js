/* 遊戲輸入工具包的 3D 示範：在 3D 場景裡打中文——字根與候選字顯示在空中的面板，送出的字寫在立體招牌上。 */
import * as THREE from '../../vendor/three/three.module.min.js';

export function startKitDemo(box) {
  const W = () => box.clientWidth, H = () => box.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W(), H());
  box.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfdcff);
  const camera = new THREE.PerspectiveCamera(50, W() / H(), 0.1, 200);
  camera.position.set(0, 3.6, 9);
  camera.lookAt(0, 4, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(5, 10, 6);
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: 0x8fcf7a }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // 招牌（木框＋可寫字的面板）
  const sign = new THREE.Group();
  const post = new THREE.MeshStandardMaterial({ color: 0x8b5a2b });
  [-3.2, 3.2].forEach((x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.4), post); p.position.set(x, 1.7, 0); sign.add(p); });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, 0.25), post);
  frame.position.y = 3.6;
  sign.add(frame);
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 360;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.3), new THREE.MeshStandardMaterial({ map: tex }));
  board.position.set(0, 3.6, 0.14);
  sign.add(board);
  scene.add(sign);
  // 浮在空中的候選字面板
  const pc = document.createElement('canvas');
  pc.width = 1024; pc.height = 160;
  const ptex = new THREE.CanvasTexture(pc);
  ptex.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1), new THREE.MeshBasicMaterial({ map: ptex, transparent: true }));
  panel.position.set(0, 6, 0.5);
  scene.add(panel);
  // 幾棵樹
  for (let i = 0; i < 8; i++) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.2), post);
    trunk.position.y = 0.6;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2, 10), new THREE.MeshStandardMaterial({ color: 0x2f8f46 }));
    leaf.position.y = 2;
    t.add(trunk, leaf);
    const a = Math.PI * (0.9 + (i / 7) * 1.2);   // 只種在招牌後方與兩側，不擋鏡頭
    t.position.set(Math.cos(a) * 12, 0, Math.sin(a) * 12 - 4);
    scene.add(t);
  }

  let text = '';
  function drawBoard() {
    const g = canvas.getContext('2d');
    g.fillStyle = '#fdf6e3'; g.fillRect(0, 0, 1024, 360);
    g.fillStyle = '#3b2a1a';
    g.font = 'bold 110px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
    g.textBaseline = 'middle';
    const t = text || '在這裡打字…';
    const lines = [t.slice(-20, -10), t.slice(-10)].filter(Boolean);
    g.globalAlpha = text ? 1 : 0.35;
    lines.forEach((l, i) => g.fillText(l, 40, lines.length === 1 ? 180 : 110 + i * 130));
    g.globalAlpha = 1;
    tex.needsUpdate = true;
  }
  function drawPanel(s) {
    const g = pc.getContext('2d');
    g.clearRect(0, 0, 1024, 160);
    if (!s.code && !s.cands.length) { ptex.needsUpdate = true; return; }
    g.fillStyle = 'rgba(15,30,60,0.88)';
    g.beginPath(); g.roundRect(0, 0, 1024, 160, 30); g.fill();
    g.font = 'bold 56px "Microsoft JhengHei","PingFang TC",sans-serif';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd34d'; g.fillText(s.names, 30, 80);
    g.fillStyle = '#fff';
    let x = 60 + g.measureText(s.names).width;
    s.cands.forEach((c, i) => { g.font = '32px sans-serif'; g.fillStyle = '#9ec5ff'; g.fillText(String(i + 1), x, 86); x += 26; g.font = 'bold 60px "Microsoft JhengHei","PingFang TC",sans-serif'; g.fillStyle = '#fff'; g.fillText(c, x, 80); x += 84; });
    ptex.needsUpdate = true;
  }
  const ime = new window.CangjieIME({
    onCommit: (t) => { text += t; drawBoard(); },
    onChange: (s) => drawPanel(s),
    onSystemIme: () => window.UI.toast('請先把電腦輸入法切到英數（按 Shift）', 'err'),
  });
  const onKey = (e) => {
    if (e.type === 'keydown' && e.key === 'Backspace' && !ime.code && !ime.cands.length) { text = Array.from(text).slice(0, -1).join(''); drawBoard(); e.preventDefault(); return; }
    if (ime.key(e)) e.preventDefault();
  };
  box.tabIndex = 0;
  box.addEventListener('keydown', onKey);
  box.addEventListener('keyup', onKey);
  drawBoard(); drawPanel(ime.state);
  let raf = 0;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    sign.rotation.y = Math.sin(now / 2500) * 0.25;
    panel.position.y = 6 + Math.sin(now / 600) * 0.08;
    panel.lookAt(camera.position);
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);
  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); });
  ro.observe(box);
  return {
    press: (k) => { if (k === 'Backspace' && !ime.code) { text = Array.from(text).slice(0, -1).join(''); drawBoard(); return; } ime.press(k); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); box.innerHTML = ''; },
  };
}
