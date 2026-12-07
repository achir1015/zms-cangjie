/* 遊戲輸入工具包：開發 3D 遊戲時可以直接放進去的倉頡輸入法（網頁／Three.js 版、Godot 4 外掛），附 3D 示範與一鍵下載。 */
(function (global) {
  'use strict';
  const { h } = global.UI;

  // ---------------------------------------------------------------- 不壓縮 ZIP（瀏覽器內產生，不用外部函式庫）
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function makeZip(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  const get = (p) => fetch(p, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('讀不到 ' + p); return r.text(); });

  async function buildWeb() {
    const map = [['cjdata.js', 'assets/data/cjdata.js'], ['cj.js', 'js/cj.js'], ['ime.js', 'js/ime.js'], ['keyboard.js', 'js/keyboard.js'], ['keyboard.css', 'css/keyboard.css'],
      ['example.html', 'kit/web/example.html'], ['README.md', 'kit/web/README.md'], ['LICENSE-rime-cangjie-LGPL-3.0.txt', 'kit/LICENSE-rime-cangjie.txt']];
    const files = [];
    for (const [n, p] of map) files.push({ name: 'cangjie-ime-web/' + n, data: await get(p) });
    return makeZip(files);
  }
  async function buildGodot() {
    const base = 'kit/godot/';
    const list = ['README.md', 'addons/cangjie_ime/plugin.cfg', 'addons/cangjie_ime/plugin.gd', 'addons/cangjie_ime/cangjie_ime.gd', 'addons/cangjie_ime/demo/demo.gd', 'addons/cangjie_ime/demo/demo.tscn'];
    const files = [];
    for (const p of list) files.push({ name: 'cangjie-ime-godot/' + p, data: await get(base + p) });
    files.push({ name: 'cangjie-ime-godot/addons/cangjie_ime/cangjie5.txt', data: global.CJ_DATA.codes + '\n' });
    files.push({ name: 'cangjie-ime-godot/addons/cangjie_ime/LICENSE-rime-cangjie-LGPL-3.0.txt', data: await get('kit/LICENSE-rime-cangjie.txt') });
    return makeZip(files);
  }

  const Page = {
    async render(main) {
      const stage = h('div', { class: 'kit-stage' });
      const kbBox = h('div');
      main.append(
        h('div', { class: 'card' }, h('h2', {}, '🧩 3D 遊戲的中文輸入工具'),
          h('p', {}, '開發 3D 遊戲時（Godot、Three.js…），系統輸入法常常出不來、候選字跑到奇怪的位置，手機與網頁匯出也不一定能打中文。這個工具包把倉頡輸入法做成遊戲元件：遊戲自己處理按鍵、自己畫候選字，任何平台都能打中文，也可以用虛擬鍵盤、手把或眼動鼠輸入。'),
          h('div', { class: 'kit-dl' },
            h('div', { class: 'kit-box' }, h('h3', {}, '🌐 網頁／Three.js 版'), h('p', {}, 'cj.js＋ime.js＋碼表＋3D 鍵盤＋範例。三行程式就能接到輸入框或 3D 畫面。'),
              h('button', { class: 'primary', onclick: (e) => this.dl(e.target, buildWeb, 'cangjie-ime-web.zip') }, '⬇ 下載網頁版工具包')),
            h('div', { class: 'kit-box' }, h('h3', {}, '🎮 Godot 4 外掛'), h('p', {}, 'addons/cangjie_ime：啟用外掛後 LineEdit／TextEdit 自動用倉頡；沒有輸入框的 3D 場景用 text_committed 訊號接文字。'),
              h('button', { class: 'primary', onclick: (e) => this.dl(e.target, buildGodot, 'cangjie-ime-godot.zip') }, '⬇ 下載 Godot 外掛')))),
        h('div', { class: 'card' }, h('h2', {}, '3D 示範：在遊戲場景裡打中文'), h('p', { class: 'hint' }, '點一下 3D 畫面再開始打倉頡：字根和候選字浮在空中，送出的字會寫在招牌上（退格鍵刪字）。這就是工具包放進遊戲後的效果。'), stage, kbBox));
      try {
        const mod = await import('./kit3d.js');
        this.demo = mod.startKitDemo(stage);
        this.kb = new global.Keyboard3D(kbBox, { tilt: false, onKey: (k) => { this.demo.press(k); stage.focus(); } });
        this._unf = this.kb.followPhysical(stage);
      } catch (e) { stage.append(h('p', { class: 'muted' }, '這個瀏覽器無法顯示 3D 示範：' + e.message)); }
    },
    async dl(btn, build, name) {
      btn.disabled = true;
      try { const blob = await build(); const p = await global.Platform.saveBlob(blob, name); global.UI.toast('已下載：' + p, 'ok'); } catch (e) { global.UI.toast('下載失敗：' + e.message, 'err'); }
      btn.disabled = false;
    },
    leave() { if (this._unf) this._unf(); if (this.demo) { this.demo.destroy(); this.demo = null; } },
  };
  Page.makeZip = makeZip;
  global.App.register('kit', Page);
})(window);
