/* 3D 倉頡鍵盤：立體鍵帽，每個鍵標示字根（日月金木…）。
 * 實體鍵盤按下、滑鼠點、手指觸控、眼動鼠停留都會有「壓下去再彈起來」的動畫；
 * 練習時下一個要按的鍵會發光提示。手機版直接用這組鍵盤打字（不跳出系統鍵盤）。 */
(function (global) {
  'use strict';
  const CJ = global.CJ;
  const ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
  ];
  // 字根分類顏色：哲理類（日月金木水火土）、筆畫類（竹戈十大中一弓）、人體類（人心手口）、字形類（尸廿山女田卜）、特別（難重）
  const GROUP = {};
  'abcdefg'.split('').forEach((c) => (GROUP[c] = 'g1'));
  'hijklmn'.split('').forEach((c) => (GROUP[c] = 'g2'));
  'opqr'.split('').forEach((c) => (GROUP[c] = 'g3'));
  'stuvwy'.split('').forEach((c) => (GROUP[c] = 'g4'));
  'xz'.split('').forEach((c) => (GROUP[c] = 'g5'));

  class Keyboard3D {
    constructor(box, opt = {}) {
      this.box = box;
      this.opt = Object.assign({ names: true, extra: true, tilt: true, dwell: 0 }, opt);
      this.keys = new Map();
      this.render();
    }
    render() {
      const b = this.box;
      b.innerHTML = '';
      b.classList.add('kb3d');
      b.classList.toggle('tilt', !!this.opt.tilt);
      const stage = document.createElement('div');
      stage.className = 'kb3d-stage';
      ROWS.forEach((row, ri) => {
        const r = document.createElement('div');
        r.className = 'kb3d-row r' + ri;
        row.forEach((k) => r.appendChild(this._key(k, this.opt.names ? CJ.NAME[k] : k.toUpperCase(), this.opt.names ? k.toUpperCase() : '', GROUP[k])));
        if (ri === 2 && this.opt.extra) {
          r.appendChild(this._key('Backspace', '⌫', '退格', 'fn wide'));
        }
        stage.appendChild(r);
      });
      if (this.opt.extra) {
        const r = document.createElement('div');
        r.className = 'kb3d-row r3';
        r.appendChild(this._key('Escape', '✕', '清除', 'fn'));
        r.appendChild(this._key(',', '，', '逗號', 'fn'));
        r.appendChild(this._key(' ', '空白', '選字', 'fn space'));
        r.appendChild(this._key('.', '。', '句號', 'fn'));
        r.appendChild(this._key('Enter', '⏎', '換行', 'fn'));
        stage.appendChild(r);
      }
      b.appendChild(stage);
    }
    _key(k, big, small, cls) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'k3d ' + (cls || '');
      el.dataset.key = k;
      el.tabIndex = -1;
      el.innerHTML = '<span class="cap"><b>' + big + '</b>' + (small ? '<i>' + small + '</i>' : '') + '</span>';
      const fire = (ev) => {
        ev.preventDefault();
        this.flash(k);
        if (this.opt.onKey) this.opt.onKey(k);
      };
      el.addEventListener('pointerdown', (ev) => { el.setPointerCapture && el.setPointerCapture(ev.pointerId); this.down(k); fire(ev); });
      el.addEventListener('pointerup', () => this.up(k));
      el.addEventListener('pointercancel', () => this.up(k));
      el.addEventListener('pointerleave', () => this.up(k));
      if (this.opt.dwell) this._dwell(el, k);
      this.keys.set(k, el);
      return el;
    }
    /** 眼動鼠：游標停留在鍵上 dwell 毫秒就當作按下 */
    _dwell(el, k) {
      let t = null;
      el.addEventListener('pointerenter', (ev) => {
        if (ev.pointerType === 'touch') return;
        el.classList.add('dwelling');
        el.style.setProperty('--dwell', this.opt.dwell + 'ms');
        t = setTimeout(() => { el.classList.remove('dwelling'); this.flash(k); if (this.opt.onKey) this.opt.onKey(k); }, this.opt.dwell);
      });
      el.addEventListener('pointerleave', () => { clearTimeout(t); el.classList.remove('dwelling'); });
    }
    _el(k) {
      if (k === 'Space') k = ' ';
      return this.keys.get(k) || this.keys.get(String(k).toLowerCase());
    }
    down(k) { const el = this._el(k); if (el) el.classList.add('down'); }
    up(k) { const el = this._el(k); if (el) el.classList.remove('down'); }
    /** 按一下的動畫（壓下去 → 彈起來 → 一圈光） */
    flash(k, ok = true) {
      const el = this._el(k);
      if (!el) return;
      el.classList.add('down');
      el.classList.remove('hit', 'miss');
      void el.offsetWidth;
      el.classList.add(ok ? 'hit' : 'miss');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove('down'), 110);
    }
    /** 提示下一個要按的鍵（可以一次多個，第一個最亮） */
    hint(keys) {
      for (const el of this.keys.values()) el.classList.remove('next', 'next2');
      (keys || []).forEach((k, i) => { const el = this._el(k); if (el) el.classList.add(i === 0 ? 'next' : 'next2'); });
    }
    /** 跟著實體鍵盤動畫（回傳取消函式） */
    followPhysical(target = document) {
      const d = (e) => { if (!e.repeat) this.down(e.key === ' ' ? ' ' : e.key); };
      const u = (e) => this.up(e.key === ' ' ? ' ' : e.key);
      target.addEventListener('keydown', d, true);
      target.addEventListener('keyup', u, true);
      const blur = () => { for (const el of this.keys.values()) el.classList.remove('down'); };
      global.addEventListener('blur', blur);
      return () => { target.removeEventListener('keydown', d, true); target.removeEventListener('keyup', u, true); global.removeEventListener('blur', blur); };
    }
    setNames(on) { this.opt.names = on; this.render(); }
  }

  Keyboard3D.GROUP = GROUP;
  global.Keyboard3D = Keyboard3D;
})(window);
