/* 首頁：學習路線、我的成績摘要、快速開始。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const P = global.Platform;

  const STEPS = [
    ['1', '認識字根', '24 個字根與輔助字形', 'learn', 'roots'],
    ['2', '字根鍵位', '看字根按鍵，練到不看鍵盤', 'practice', 'key'],
    ['3', '單字練習', '一碼字、兩碼字、常用字', 'practice', 'char'],
    ['4', '詞語與標點', '常用詞、全形標點直接打', 'practice', 'punct'],
    ['5', '文章練習', '原稿對照，速度與正確率', 'practice', 'article'],
    ['6', '輸入檢定', '計時測驗，看看自己的等級', 'exam', null],
  ];

  global.App.register('home', {
    async render(main) {
      const name = P.user ? P.user.name : '';
      const hero = h('section', { class: 'hero' },
        h('div', {}, h('h1', {}, (name ? name + '，' : '') + '歡迎來學倉頡！'),
          h('p', {}, '倉頡輸入法看字形打字，不用注音也能打中文。跟著下面六個步驟，從字根一路練到輸入檢定；累了就去玩 3D 字雨太空戰。'),
          h('div', { class: 'acts' },
            h('button', { class: 'primary big', onclick: () => global.App.go('learn') }, '📖 開始學習'),
            h('button', { class: 'big', onclick: () => global.App.go('games') }, '🎮 玩遊戲'),
            h('button', { class: 'big', id: 'homeGuide', onclick: () => global.Guide && global.Guide.menu() }, '🔊 聽小柯語音教學'))),
        h('div', { class: 'hero-kb', id: 'heroKb' }));
      const path = h('section', { class: 'card' }, h('h2', {}, '學習路線'),
        h('div', { class: 'path' }, STEPS.map(([n, t, d, p, a]) => h('button', { class: 'step', onclick: () => global.App.go(p, a) }, h('span', { class: 'n' }, n), h('b', {}, t), h('small', {}, d)))));
      const stats = h('section', { class: 'card' }, h('h2', {}, '我的進度'), h('div', { class: 'muted' }, '讀取中…'));
      main.append(hero, path, stats);
      const kb = new global.Keyboard3D(main.querySelector('#heroKb'), { extra: false });
      let i = 0;
      const demo = 'oiar grmbc';
      this.t = setInterval(() => { const k = demo[i++ % demo.length]; if (k !== ' ') kb.flash(k); }, 520);
      try {
        const s = await global.Store.summary();
        const weak = await global.Store.weak();
        stats.innerHTML = '';
        stats.append(h('h2', {}, '我的進度'),
          h('div', { class: 'kpis' },
            kpi(s.count, '練習次數'), kpi(s.chars, '累計打字'), kpi(Math.round(s.seconds / 60), '練習分鐘'),
            kpi(((s.best.article || s.best.char || {}).cpm || 0), '最快字／分'), kpi(s.exam ? s.exam.grade : '—', '檢定最佳等級')),
          weak.length ? h('div', { class: 'weak' }, h('b', {}, '常打錯的字：'), weak.slice(0, 20).map((c) => h('span', { class: 'wk', title: global.CJ.names(global.CJ.code(c)) }, c)),
            h('button', { class: 'small', onclick: () => global.App.go('practice', 'char:c-weak') }, '弱字複習 ▶')) : h('p', { class: 'muted' }, '還沒有打錯紀錄。開始練習後，這裡會列出您常打錯的字，方便複習。'));
      } catch (e) { stats.append(h('p', { class: 'muted' }, e.message)); }
    },
    leave() { clearInterval(this.t); },
  });
  function kpi(v, t) { return h('div', { class: 'kpi' }, h('b', {}, v), h('small', {}, t)); }
})(window);
