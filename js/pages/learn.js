/* 學倉頡：字根（含輔助字形與例字）、取碼規則、查字碼（3D 鍵盤示範打法）。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const CJ = global.CJ;
  const C = global.CJ_CONTENT;
  const G = global.Keyboard3D.GROUP;

  function codeChips(ch) {
    const code = CJ.code(ch);
    return h('span', { class: 'chips' }, Array.from(code).map((c) => h('span', { class: 'root sm ' + G[c] }, h('b', {}, CJ.NAME[c]), h('i', {}, c.toUpperCase()))));
  }

  const Page = {
    async render(main, arg) {
      this.sub = arg || 'roots';
      const bar = h('div', { class: 'subtabs' },
        [['roots', '24 個字根'], ['rules', '取碼規則'], ['lookup', '查字碼與示範']].map(([k, t]) => h('button', { 'data-s': k, class: k === this.sub ? 'on' : '', onclick: () => this.show(k) }, t)));
      this.body = h('div', { class: 'learn-body' });
      main.append(bar, this.body);
      this.bar = bar;
      this.show(this.sub);
    },
    show(k) {
      this.sub = k;
      global.UI.$$('button', this.bar).forEach((b) => b.classList.toggle('on', b.dataset.s === k));
      this.body.innerHTML = '';
      clearInterval(this.t);
      if (k === 'roots') this.roots();
      else if (k === 'rules') this.rules();
      else this.lookup();
    },
    roots() {
      const kbBox = h('div', { id: 'learnKb' });
      const detail = h('div', { class: 'card root-detail' }, h('p', { class: 'muted' }, '點鍵盤上的鍵、或下面的字根卡片，看這個字根代表哪些形狀，以及例字怎麼打。'));
      const groups = {};
      C.roots.forEach((r) => (groups[r.g] = groups[r.g] || []).push(r));
      const list = h('div', { class: 'root-groups' }, Object.entries(groups).map(([g, rs]) => h('div', { class: 'card' },
        h('h3', {}, g, h('small', {}, '　' + rs.map((r) => r.n).join(''))),
        h('div', { class: 'root-cards' }, rs.map((r) => h('button', { class: 'root-card ' + G[r.k], onclick: () => pick(r.k) }, h('b', {}, r.n), h('i', {}, r.k.toUpperCase()), h('small', {}, r.shapes.split('、').slice(0, 3).join('、'))))))));
      this.body.append(h('div', { class: 'card' }, h('h2', {}, '倉頡鍵盤'), h('p', { class: 'hint' }, '口訣：日月金木水火土、竹戈十大中一弓、人心手口、尸廿山女田卜。顏色代表四大類，X 是「難」、Z 是「重」。'), kbBox), detail, list);
      const kb = new global.Keyboard3D(kbBox, { extra: false, onKey: (k) => pick(k) });
      const pick = (k) => {
        const r = C.roots.find((x) => x.k === k);
        if (!r) return;
        kb.hint([k]);
        detail.innerHTML = '';
        const ex = Array.from(r.ex).filter((c) => CJ.code(c) || CJ.codes(c).length);
        detail.append(h('div', { class: 'rd-head' }, h('span', { class: 'root-card big ' + G[k] }, h('b', {}, r.n), h('i', {}, k.toUpperCase())),
          h('div', {}, h('h2', {}, r.n + '（' + k.toUpperCase() + '）　' + r.g), h('p', {}, h('b', {}, '代表的形狀：'), r.shapes), h('p', { class: 'tip' }, '💡 ' + r.tip))),
          k === 'z' ? h('p', {}, '例：', ['，', '。', '？', '「'].map((p) => h('span', { class: 'ex' }, h('b', {}, p), ' ', (CJ.codes(p).find((c) => c[0] === 'z') || '').toUpperCase(), '（', CJ.names(CJ.codes(p).find((c) => c[0] === 'z') || ''), '）'))) :
            h('div', { class: 'ex-list' }, ex.map((c) => h('button', { class: 'ex', onclick: () => this.lookup(c) }, h('b', {}, c), codeChips(c), h('small', {}, CJ.code(c).toUpperCase())))));
      };
      pick('a');
    },
    rules() {
      this.body.append(h('div', { class: 'rule-cards' }, C.rules.map((r, i) => h('div', { class: 'card rule' },
        h('div', { class: 'rule-n' }, i + 1), h('h3', {}, r.t), h('p', {}, r.d),
        h('div', { class: 'ex-list' }, Array.from(r.ex).map((c) => {
          const code = CJ.code(c) || (CJ.codes(c).find((x) => x[0] === 'z') || '');
          return h('button', { class: 'ex', onclick: () => this.lookup(c) }, h('b', {}, c), code && CJ.code(c) ? codeChips(c) : h('small', {}, CJ.punctKey(c) ? CJ.punctKey(c).how : ''), h('small', {}, code.toUpperCase()));
        }))))));
    },
    lookup(ch) {
      if (this.sub !== 'lookup') { this.sub = 'lookup'; global.UI.$$('button', this.bar).forEach((b) => b.classList.toggle('on', b.dataset.s === 'lookup')); }
      this.body.innerHTML = '';
      clearInterval(this.t);
      const inp = h('input', { class: 'big-input', placeholder: '輸入中文字（可以一次很多字），或倉頡碼（例如 oiar）', value: ch || '倉頡輸入法' });
      const out = h('div', { class: 'lookup-out' });
      const kbBox = h('div');
      const demoBtn = h('button', { class: 'primary' }, '▶ 示範打法');
      this.body.append(h('div', { class: 'card' }, h('h2', {}, '查字碼'), h('div', { class: 'row-flex' }, inp, demoBtn),
        h('p', { class: 'hint' }, '貼上一段文字，就能看到每個字的倉頡碼；按「示範打法」，3D 鍵盤會一個鍵一個鍵按給您看。輸入英文字母則查這個碼有哪些字。'), out),
      h('div', { class: 'card' }, kbBox));
      const kb = new global.Keyboard3D(kbBox, { extra: true });
      const run = () => {
        const v = inp.value.trim();
        out.innerHTML = '';
        if (/^[a-z]{1,5}$/i.test(v)) {
          const code = v.toLowerCase();
          const list = CJ.lookup(code);
          const pre = CJ.prefix(code, 30);
          out.append(h('p', {}, h('b', {}, code.toUpperCase() + '（' + CJ.names(code) + '）'), list.length ? '：' : '：沒有這個碼的字'),
            h('div', { class: 'ex-list' }, list.map((c, i) => h('span', { class: 'ex' }, h('b', {}, c), h('small', {}, i ? '第 ' + (i + 1) + ' 個（按 ' + (i + 1) + '）' : '第一個（空白鍵）')))),
            pre.length ? h('p', { class: 'muted' }, '以 ' + code.toUpperCase() + ' 開頭的常用字：' + pre.join(' ')) : null);
          return;
        }
        for (const c of Array.from(v).slice(0, 200)) {
          if (/\s/.test(c)) continue;
          const code = CJ.code(c);
          if (code) {
            const pos = CJ.position(c);
            out.append(h('div', { class: 'lk' }, h('b', { class: 'lk-ch' }, c), codeChips(c), h('code', {}, code.toUpperCase()),
              h('small', { class: 'muted' }, '速成 ' + CJ.quick(c).toUpperCase() + (pos > 0 ? '　｜同碼第 ' + (pos + 1) + ' 個' : ''))));
          } else {
            const p = CJ.punctKey(c);
            out.append(h('div', { class: 'lk' }, h('b', { class: 'lk-ch' }, c), h('span', { class: 'muted' }, p ? p.how : '碼表沒有這個字')));
          }
        }
      };
      inp.addEventListener('input', run);
      demoBtn.onclick = () => {
        clearInterval(this.t);
        const seq = [];
        for (const c of Array.from(inp.value.trim())) {
          const code = CJ.code(c);
          if (code) { seq.push(...code, ' '); const pos = CJ.position(c); if (pos > 0) seq.splice(seq.length - 1, 1, String(pos + 1)); }
          else { const p = CJ.punctKey(c); if (p && p.key.length === 1) seq.push(p.key); }
        }
        let i = 0;
        const rows = Array.from(out.querySelectorAll('.lk'));
        let ci = 0;
        this.t = setInterval(() => {
          if (i >= seq.length) { clearInterval(this.t); kb.hint([]); rows.forEach((r) => r.classList.remove('now')); return; }
          const k = seq[i++];
          rows.forEach((r, j) => r.classList.toggle('now', j === ci));
          kb.hint([k === ' ' || /\d/.test(k) ? ' ' : k]);
          kb.flash(/\d/.test(k) ? ' ' : k);
          if (k === ' ' || /\d/.test(k) || ',.[]'.includes(k)) ci++;
        }, 480);
      };
      run();
    },
    leave() { clearInterval(this.t); },
  };
  global.App.register('learn', Page);
})(window);
