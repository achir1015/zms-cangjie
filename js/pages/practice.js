/* 練習：字根鍵位、單字、詞語、標點符號、文章。上方設定列可以切換提示、標點模式（要打／自動帶過）、半形算對、速成、眼動鼠停留。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const CJ = global.CJ;
  const C = global.CJ_CONTENT;
  const P = global.Platform;

  const CATS = [
    ['key', '字根鍵位', '看字根按鍵'],
    ['char', '單字', '一碼字到常用 3000 字'],
    ['word', '詞語', '常用詞語'],
    ['punct', '標點符號', '全形標點直接打'],
    ['article', '文章', '原稿對照練習'],
  ];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const Page = {
    opt: { hints: true, punct: 'type', halfOk: false, quick: false, dwell: 0, count: 40, names: true },
    async render(main, arg) {
      const pref = await global.Store.pref().catch(() => ({}));
      if (pref.practice) Object.assign(this.opt, pref.practice);
      this.main = main;
      const [cat, lesson] = String(arg || 'key').split(':');
      this.cat = CATS.some((c) => c[0] === cat) ? cat : 'key';
      this.menu(lesson);
    },
    savePref() { global.Store.pref({ practice: this.opt }).catch(() => 0); },
    async menu(autoLesson) {
      this.leave();
      const main = this.main;
      main.innerHTML = '';
      const tabs = h('div', { class: 'subtabs' }, CATS.map(([k, t]) => h('button', { class: k === this.cat ? 'on' : '', onclick: () => { this.cat = k; this.menu(); } }, t)));
      const list = h('div', { class: 'lesson-grid' });
      main.append(tabs, this.settings(), list);
      const items = await this.lessons();
      items.forEach((L) => list.append(h('button', { class: 'lesson-card', onclick: () => this.start(L) }, h('b', {}, L.t), h('small', {}, L.d || ''))));
      if (this.cat === 'article' && (P.can('ART', 2) || !P.desktop)) list.append(h('button', { class: 'lesson-card add', onclick: () => global.App.go('admin', 'articles') }, h('b', {}, '＋ 自訂文章'), h('small', {}, '貼上自己的文章來練習')));
      if (autoLesson) { const L = items.find((x) => x.id === autoLesson); if (L) this.start(L); }
    },
    settings() {
      const o = this.opt;
      const chk = (key, label, title) => h('label', { class: 'chk', title }, h('input', { type: 'checkbox', checked: o[key], onchange: (e) => { o[key] = e.target.checked; this.savePref(); } }), label);
      return h('div', { class: 'settings-bar' },
        chk('hints', '顯示字碼提示', '在下方顯示字根，並讓鍵盤上下一個要按的鍵發光'),
        h('label', { class: 'chk', title: '使用者需求：練習時可以切換標點符號要不要打' }, '標點：',
          h('select', { onchange: (e) => { o.punct = e.target.value; this.savePref(); } },
            h('option', { value: 'type', selected: o.punct === 'type' }, '要打（中文模式直接按 , . [ ]）'),
            h('option', { value: 'skip', selected: o.punct === 'skip' }, '自動帶過（只練中文字）'))),
        chk('halfOk', '半形標點也算對'),
        chk('quick', '速成（只打頭尾碼）', '速成輸入法：取倉頡碼第一碼與最後一碼'),
        this.cat === 'key' ? chk('names', '鍵盤顯示字根名稱') : null,
        h('label', { class: 'chk', title: '眼動鼠、頭控滑鼠使用者：游標停在鍵上自動按下' }, '眼動鼠停留：',
          h('select', { onchange: (e) => { o.dwell = Number(e.target.value); this.savePref(); } },
            [[0, '關閉'], [700, '0.7 秒'], [1000, '1 秒'], [1500, '1.5 秒']].map(([v, t]) => h('option', { value: v, selected: o.dwell === v }, t)))),
        h('label', { class: 'chk' }, '題數：', h('select', { onchange: (e) => { o.count = Number(e.target.value); this.savePref(); } },
          [20, 40, 60, 100].map((v) => h('option', { value: v, selected: o.count === v }, v)))));
    },
    async lessons() {
      const cat = this.cat;
      if (cat === 'key') return C.keyLessons.map((L) => ({ id: L.id, t: L.t, d: L.keys.length + ' 個鍵', kind: 'key', keys: L.keys }));
      if (cat === 'char') return C.charLessons.map((L) => ({ id: L.id, t: L.t, d: L.n ? L.n + ' 字隨機出題' : '', kind: 'char', L }));
      if (cat === 'word') return C.wordLessons.map((L) => ({ id: L.id, t: L.t, d: '隨機出題', kind: 'word', L }));
      if (cat === 'punct') return C.punctLessons.map((L) => ({ id: L.id, t: L.t, d: L.text.slice(0, 16) + '…', kind: 'punct', text: L.text }));
      const arts = await global.Store.articles('article');
      return arts.map((a) => ({ id: String(a.id), t: a.title, d: (a.level || '') + '　' + (a.chars || 0) + ' 字' + (a.custom ? '　（自訂）' : ''), kind: 'article', a }));
    },
    async target(L) {
      const n = this.opt.count;
      if (L.kind === 'punct') return L.text;
      if (L.kind === 'article') { const a = await global.Store.article(L.a); return a.body; }
      if (L.kind === 'word') {
        const pool = CJ.words.slice(L.L.from, L.L.from + L.L.n);
        return shuffle(pool.slice()).slice(0, Math.max(8, Math.round(n / 2.5))).join(' ');
      }
      const top = CJ.freq.slice(0, 3000);
      let pool;
      if (L.L.pick === 'len1') pool = top.filter((c) => CJ.code(c).length === 1);
      else if (L.L.pick === 'len2') pool = top.slice(0, 1500).filter((c) => CJ.code(c).length === 2);
      else if (L.L.pick === 'dup') pool = top.slice(0, 2500).filter((c) => CJ.position(c) > 0);
      else if (L.L.pick === 'weak') { pool = await global.Store.weak(); if (!pool.length) { global.UI.alert('還沒有打錯的紀錄，先去做幾次單字或文章練習吧！'); return null; } }
      else pool = CJ.freq.slice(L.L.from, L.L.from + L.L.n);
      const out = [];
      while (out.length < n) out.push(...shuffle(pool.slice()));
      return out.slice(0, n).join('');
    },
    async start(L) {
      const text = L.kind === 'key' ? null : await this.target(L);
      if (L.kind !== 'key' && !text) return;
      this.leave();
      const main = this.main;
      main.innerHTML = '';
      const box = h('div', { class: 'drill-wrap' });
      main.append(h('div', { class: 'run-bar' }, h('button', { onclick: () => this.menu() }, '◀ 回課程'), h('h2', {}, L.t),
        h('span', { class: 'grow' }), h('button', { onclick: () => this.start(L) }, '↻ 重新開始')), box);
      const finish = async (r) => {
        const kindName = { key: 'key', char: 'char', word: 'word', punct: 'punct', article: 'article' }[L.kind];
        try { await global.Store.saveRecord(Object.assign({ kind: kindName, item: L.id, title: L.t }, r, { score: r.correct })); } catch (e) { global.UI.toast('成績沒有存到：' + e.message, 'err'); }
        const card = global.App.resultCard(Object.assign({ unit: L.kind === 'key' ? '鍵／分' : '字／分' }, r), '🎉 ' + L.t + ' 完成！',
          h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => this.start(L) }, '再練一次'), h('button', { onclick: () => this.menu() }, '選別的課程')));
        global.UI.dialog({ title: '練習結果', body: card, buttons: [] });
      };
      const o = this.opt;
      if (L.kind === 'key') this.drill = new global.KeyDrill(box, L.keys, { count: o.count, names: o.names, dwell: o.dwell, onFinish: finish });
      else this.drill = new global.TextDrill(box, text, { hints: o.hints, punct: L.kind === 'punct' ? 'type' : o.punct, halfOk: o.halfOk, quick: o.quick, dwell: o.dwell, perLine: L.kind === 'article' ? 20 : 20, onFinish: finish });
    },
    leave() { if (this.drill) { this.drill.destroy(); this.drill = null; } },
  };
  global.App.register('practice', Page);
})(window);
