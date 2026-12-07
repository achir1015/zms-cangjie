/* 遊戲：3D 字雨太空戰（Three.js）、字根打地鼠。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const CJ = global.CJ;

  const Page = {
    async render(main, arg) {
      this.main = main;
      if (arg === 'space') return this.space('easy');
      if (arg === 'mole') return this.mole();
      this.menu();
    },
    menu() {
      this.leave();
      const m = this.main;
      m.innerHTML = '';
      m.append(h('div', { class: 'game-grid' },
        h('div', { class: 'card game-card space' },
          h('div', { class: 'gc-art' }, '🚀'), h('h2', {}, '3D 字雨太空戰'),
          h('p', {}, '中文字乘著隕石從太空深處飛過來！用倉頡打出那個字，飛船就發射雷射擊落它。打到一半時，符合字根的隕石會亮黃色鎖定。'),
          h('div', { class: 'acts' }, [['easy', '入門（一、二碼字）'], ['normal', '普通（常用 400 字）'], ['hard', '困難（常用 1500 字）']].map(([lv, t]) =>
            h('button', { class: lv === 'easy' ? 'primary' : '', onclick: () => this.space(lv) }, t)))),
        h('div', { class: 'card game-card mole' },
          h('div', { class: 'gc-art' }, '🐹'), h('h2', {}, '字根打地鼠'),
          h('p', {}, '地鼠舉著字根牌冒出來，在它躲回去之前按下對應的鍵！60 秒內看你能打幾隻，最適合剛背完字根的時候玩。'),
          h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => this.mole() }, '開始'), h('button', { onclick: () => this.mole(true) }, '進階（鍵盤不顯示字根）')))));
    },
    async space(level) {
      this.leave();
      const m = this.main;
      m.innerHTML = '';
      const stage = h('div', { class: 'g-stage' });
      const kbBox = h('div', { class: 'g-kb' });
      const showKb = global.Platform.mobileApp || matchMedia('(pointer: coarse)').matches;
      m.append(h('div', { class: 'run-bar' }, h('button', { onclick: () => this.menu() }, '◀ 遊戲選單'), h('h2', {}, '3D 字雨太空戰'),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: showKb, onchange: (e) => kbBox.classList.toggle('hide', !e.target.checked) }), '顯示 3D 鍵盤'),
        h('span', { class: 'grow' }), h('button', { onclick: () => this.space(level) }, '↻ 重新開始')), stage, kbBox);
      kbBox.classList.toggle('hide', !showKb);
      stage.append(h('div', { class: 'g-over' }, h('p', {}, '載入 3D 場景中…')));
      let mod;
      try { mod = await import('./space3d.js'); } catch (e) { stage.innerHTML = ''; stage.append(h('div', { class: 'g-over' }, h('p', {}, '這個瀏覽器無法載入 3D 遊戲：' + e.message))); return; }
      stage.innerHTML = '';
      this.game = mod.startSpace(stage, { level, hints: level !== 'hard', onEnd: (r) => this.over('space3d', '3D 字雨太空戰', r, () => this.space(level)) });
      this.kb = new global.Keyboard3D(kbBox, { extra: true, tilt: false, onKey: (k) => { this.game.press(k); stage.focus(); } });
      this._unf = this.kb.followPhysical(stage);
    },
    mole(hard) {
      this.leave();
      const m = this.main;
      m.innerHTML = '';
      const field = h('div', { class: 'mole-field', tabindex: '0' });
      const hud = h('div', { class: 'drill-head' });
      const kbBox = h('div');
      m.append(h('div', { class: 'run-bar' }, h('button', { onclick: () => this.menu() }, '◀ 遊戲選單'), h('h2', {}, '字根打地鼠' + (hard ? '（進階）' : '')), h('span', { class: 'grow' }), h('button', { onclick: () => this.mole(hard) }, '↻ 重新開始')), hud, field, kbBox);
      const holes = [];
      for (let i = 0; i < 9; i++) {
        const mole = h('div', { class: 'mole' }, h('div', { class: 'mole-body' }, h('span', { class: 'sign' })));
        const hole = h('div', { class: 'hole' }, mole);
        field.append(hole);
        holes.push({ hole, mole, key: '', up: false, t: 0 });
      }
      const keys = 'abcdefghijklmnopqrstuvwy';
      const st = { score: 0, hit: 0, miss: 0, left: 60, chars: {} };
      const kb = new global.Keyboard3D(kbBox, { extra: false, names: !hard, onKey: (k) => whack(k) });
      this.kb = kb;
      const draw = () => { hud.innerHTML = ''; hud.append(h('span', { class: 'chip big' }, '⏱ ' + st.left + ' 秒'), h('span', { class: 'chip' }, '🏆 ', h('b', {}, st.score)), h('span', { class: 'chip' }, '打中 ', h('b', {}, st.hit)), h('span', { class: 'chip bad' }, '打錯 ', h('b', {}, st.miss))); };
      const pop = () => {
        const free = holes.filter((x) => !x.up);
        if (!free.length) return;
        const x = free[Math.floor(Math.random() * free.length)];
        let k; do { k = keys[Math.floor(Math.random() * keys.length)]; } while (holes.some((y) => y.up && y.key === k));
        x.key = k; x.up = true;
        x.mole.querySelector('.sign').textContent = CJ.NAME[k];
        x.mole.classList.remove('hit'); x.mole.classList.add('up');
        const life = Math.max(1100, 2600 - (60 - st.left) * 22);
        x.t = setTimeout(() => { if (x.up) { x.up = false; x.mole.classList.remove('up'); const n = CJ.NAME[x.key]; (st.chars[n] = st.chars[n] || [0, 0])[1]++; } }, life);
      };
      const whack = (k) => {
        if (st.left <= 0) return;
        const x = holes.find((y) => y.up && y.key === k);
        if (x) {
          clearTimeout(x.t); x.up = false; x.mole.classList.add('hit');
          setTimeout(() => x.mole.classList.remove('up'), 160);
          st.hit++; st.score += 10; kb.flash(k, true);
          const n = CJ.NAME[k]; (st.chars[n] = st.chars[n] || [0, 0])[0]++;
        } else { st.miss++; st.score = Math.max(0, st.score - 3); kb.flash(k, false); }
        draw();
      };
      field.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) { global.UI.toast('請先把電腦輸入法切到英數（按 Shift）', 'err'); return; }
        if (e.key.length === 1 && /[a-z]/i.test(e.key)) { e.preventDefault(); whack(e.key.toLowerCase()); }
      });
      this._unf = kb.followPhysical(field);
      draw();
      setTimeout(() => field.focus(), 50);
      this.timers = [setInterval(() => { if (Math.random() < 0.9) pop(); if (st.left < 40 && Math.random() < 0.5) pop(); }, 700),
        setInterval(() => { st.left--; draw(); if (st.left <= 0) { this.leaveTimers(); holes.forEach((x) => { clearTimeout(x.t); x.mole.classList.remove('up'); });
          this.over('mole', '字根打地鼠', { score: st.score, correct: st.hit, wrong: st.miss, seconds: 60, cpm: st.hit, accuracy: st.hit + st.miss ? +(100 * st.hit / (st.hit + st.miss)).toFixed(1) : 0, chars: st.chars, total: st.hit + st.miss }, () => this.mole(hard)); } }, 1000)];
    },
    async over(item, title, r, again) {
      try { await global.Store.saveRecord(Object.assign({ kind: 'game', item, title }, r, { chars: item === 'mole' ? {} : r.chars })); } catch (e) { global.UI.toast('成績沒有存到：' + e.message, 'err'); }
      const card = global.App.resultCard(Object.assign({}, r, { unit: item === 'mole' ? '隻／分' : '字／分' }), '🏆 得分 ' + r.score + (r.wave ? '（撐到第 ' + r.wave + ' 波）' : ''),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => { close(); again(); } }, '再玩一次'), h('button', { onclick: () => { close(); this.menu(); } }, '回遊戲選單')));
      const close = global.UI.dialog({ title: title + '　遊戲結束', body: card, buttons: [] });
    },
    leaveTimers() { (this.timers || []).forEach(clearInterval); this.timers = []; },
    leave() {
      this.leaveTimers();
      if (this._unf) { this._unf(); this._unf = null; }
      if (this.game) { this.game.destroy(); this.game = null; }
    },
  };
  global.App.register('games', Page);
})(window);
