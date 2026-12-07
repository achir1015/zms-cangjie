/* 輸入板：不用安裝系統輸入法，直接用倉頡打中文，再複製到別的程式。
 * Shift 切中／英、Ctrl＋句點 切全形／半形標點、符號表、速成、聯想詞、快打（唯一候選字自動送出）。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const CJ = global.CJ;
  const LS = 'zms-cangjie.pad';

  const SYMS = [
    ['常用標點', '，。、；：？！…—「」『』（）《》〈〉“”‘’～・'],
    ['括號', '【】〔〕〖〗［］｛｝﹁﹂﹃﹄︵︶'],
    ['數學', '＋－×÷＝≠≒＜＞≦≧∞√∵∴％‰°℃'],
    ['箭頭圖形', '→←↑↓↖↗↘↙○●◎◇◆□■△▲▽▼☆★※♀♂'],
    ['單位', '㎜㎝㎞㎡㏄㎎㎏㏕＄￥￡€'],
  ];

  const Page = {
    async render(main) {
      const pref = await global.Store.pref().catch(() => ({}));
      const po = Object.assign({ quick: false, follow: true, express: false, kb: true, size: 22 }, pref.pad || {});
      const ta = h('textarea', { class: 'pad', spellcheck: 'false', placeholder: '直接開始打倉頡！例如：人戈日口（OIAR）＋空白 ＝ 倉。\n按 Shift 切換中／英，Ctrl＋句點 切換全形／半形標點。' });
      ta.value = localStorage.getItem(LS) || '';
      ta.style.fontSize = po.size + 'px';
      const status = h('div', { class: 'pad-status' });
      const candBox = h('div', { class: 'pad-cands' });
      const last = h('div', { class: 'pad-last' });
      const kbBox = h('div');
      const save = () => global.Store.pref({ pad: po }).catch(() => 0);
      const ime = new global.CangjieIME({
        quick: po.quick, follow: po.follow, express: po.express,
        onChange: (s) => drawCands(s),
        onSystemIme: () => global.UI.toast('偵測到電腦的中文輸入法還開著：請按 Shift（或 Win＋空白鍵）切到英數，本輸入板自己就是倉頡。', 'err'),
      });
      this.ime = ime;
      ime.attach(ta, { keepOnBlur: true });
      const prevCommit = ime.opt.onCommit;
      ime.opt.onCommit = (t) => { prevCommit(t); const ch = Array.from(t).pop(); if (CJ.code(ch)) showLast(ch); };
      ta.addEventListener('input', () => localStorage.setItem(LS, ta.value));
      function drawCands(s) {
        candBox.innerHTML = '';
        candBox.append(h('span', { class: 'code' }, s.code ? h('span', {}, h('b', {}, s.names), ' ' + s.code.toUpperCase()) : (s.follow ? '聯想：' : '')),
          s.cands.map((c, i) => h('button', { class: 'cand', onmousedown: (e) => { e.preventDefault(); ime.pick(i); } }, h('small', {}, i + 1), c)),
          s.pages > 1 ? h('small', { class: 'muted' }, (s.page + 1) + '/' + s.pages) : null);
        status.innerHTML = '';
        status.append(
          h('button', { class: 'mode ' + (s.chinese ? 'zh' : 'en'), onclick: () => { ime.toggleChinese(); ta.focus(); } }, s.chinese ? '中 倉頡' : '英 English'),
          h('button', { class: 'mode', onclick: () => { ime.togglePunct(); ta.focus(); } }, s.fullPunct ? '全形標點 ，。' : '半形標點 ,.'),
          h('span', { class: 'muted' }, 'Shift 切換中英　Ctrl＋. 切換標點　空白／數字 選字　- = 翻頁　Esc 清除'));
      }
      function showLast(ch) {
        const code = CJ.code(ch);
        last.innerHTML = '';
        last.append(h('b', {}, ch), h('span', {}, CJ.names(code)), h('code', {}, code.toUpperCase()));
      }
      const tog = (key, label, apply) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: po[key], onchange: (e) => { po[key] = e.target.checked; apply && apply(po[key]); save(); ta.focus(); } }), label);
      const symPanel = h('div', { class: 'sym-panel hide' }, SYMS.map(([t, s]) => h('div', {}, h('b', {}, t), Array.from(s).map((c) => h('button', { onmousedown: (e) => { e.preventDefault(); ta.setRangeText(c, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } }, c)))));
      main.append(h('div', { class: 'card pad-card' },
        h('div', { class: 'toolbar' },
          tog('quick', '速成', (v) => ime.setQuick(v)), tog('follow', '聯想詞', (v) => (ime.opt.follow = v)), tog('express', '快打（唯一字自動送出）', (v) => (ime.opt.express = v)),
          h('button', { onclick: () => { symPanel.classList.toggle('hide'); } }, '符號表'),
          h('button', { onclick: () => { po.size = Math.min(48, po.size + 2); ta.style.fontSize = po.size + 'px'; save(); } }, 'A＋'),
          h('button', { onclick: () => { po.size = Math.max(14, po.size - 2); ta.style.fontSize = po.size + 'px'; save(); } }, 'A－'),
          h('span', { class: 'grow' }),
          h('button', { class: 'primary', onclick: async () => { try { await navigator.clipboard.writeText(ta.value); global.UI.toast('已複製，可以貼到其他程式', 'ok'); } catch (e) { ta.select(); document.execCommand('copy'); global.UI.toast('已複製', 'ok'); } } }, '📋 複製全部'),
          h('button', { onclick: () => global.Platform.saveText(ta.value, '倉頡輸入板.txt', 'text/plain').then((p) => global.UI.toast('已存檔：' + p, 'ok')) }, '💾 存成文字檔'),
          h('button', { onclick: async () => { if (await global.UI.confirm('要清除輸入板的全部文字嗎？', '清除')) { ta.value = ''; localStorage.removeItem(LS); ta.focus(); } } }, '🗑 清除')),
        symPanel, status, candBox, ta, h('div', { class: 'pad-foot' }, last, tog('kb', '顯示 3D 鍵盤', (v) => kbBox.classList.toggle('hide', !v)))),
      kbBox);
      const kb = new global.Keyboard3D(kbBox, { onKey: (k) => {
        ta.focus();
        if (ime.press(k)) return;
        if (k === 'Backspace') { const s = ta.selectionStart; if (s > 0) ta.setRangeText('', s - 1, s, 'end'); }
        else if (k === 'Enter') ta.setRangeText('\n', ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
      } });
      kbBox.classList.toggle('hide', !po.kb);
      this._unf = kb.followPhysical(ta);
      if (global.Platform.mobileApp || matchMedia('(pointer: coarse)').matches) ta.setAttribute('inputmode', 'none');   // 手機用 3D 鍵盤打字，不跳系統鍵盤
      drawCands(ime.state);
      setTimeout(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; }, 50);
    },
    leave() { if (this._unf) this._unf(); },
  };
  global.App.register('pad', Page);
})(window);
