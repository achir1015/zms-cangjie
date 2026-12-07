/* 成績：進步曲線、紀錄列表、班級排行（老師可以看全部學員、匯出 CSV）。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const P = global.Platform;
  const KIND = { key: '字根鍵位', char: '單字', word: '詞語', punct: '標點', article: '文章', game: '遊戲', exam: '檢定', free: '輸入板' };

  const Page = {
    async render(main) {
      this.main = main;
      this.who = '';
      this.kind = '';
      const teacher = P.desktop && P.can('RPT', 2);
      const kindSel = h('select', { onchange: (e) => { this.kind = e.target.value; this.load(); } }, h('option', { value: '' }, '全部種類'), Object.entries(KIND).map(([k, t]) => h('option', { value: k }, t)));
      this.whoSel = h('select', { onchange: (e) => { this.who = e.target.value; this.load(); } }, h('option', { value: '' }, '我自己'), teacher ? h('option', { value: '*' }, '全部學員') : null);
      this.chartBox = h('canvas', { class: 'chart' });
      this.sum = h('div', { class: 'kpis' });
      this.table = h('div', { class: 'table-wrap' });
      this.rank = h('div');
      main.append(h('div', { class: 'card' }, h('div', { class: 'row-flex' }, h('h2', {}, '📈 成績'), h('span', { class: 'grow' }), teacher ? this.whoSel : null, kindSel,
        h('button', { onclick: () => this.csv() }, '匯出 CSV')), this.sum, h('h3', {}, '近 60 天速度（每分鐘字數）與正確率'), this.chartBox),
      h('div', { class: 'card' }, h('h3', {}, '練習紀錄'), this.table),
      P.desktop ? h('div', { class: 'card' }, h('h3', {}, '🏅 排行榜（近 30 天最佳成績）'), this.rank) : null);
      if (teacher) {
        try { const users = await P.get('users').catch(() => null); if (users) users.filter((u) => u.uid !== P.user.uid).forEach((u) => this.whoSel.append(h('option', { value: u.uid }, u.name + '（' + u.uid + '）'))); } catch (e) { /* 只有系統管理員能列使用者；老師用「全部學員」 */ }
      }
      if (!P.desktop && !global.Store.hasLocalDemo()) {
        main.querySelector('.card').append(h('p', { class: 'hint' }, '還沒有成績嗎？可以先到「系統 → 虛擬範例」載入範例成績，看看圖表長什麼樣子。'));
      }
      await this.load();
      if (P.desktop) this.loadRank('exam', '');
    },
    async load() {
      const who = this.who;
      try {
        if (who !== '*') {
          const s = await global.Store.summary(who);
          this.sum.innerHTML = '';
          this.sum.append(kpi(s.count, '練習次數'), kpi(s.chars, '累計正確字數'), kpi(Math.round(s.seconds / 60), '練習分鐘'), kpi(s.exam ? s.exam.grade + '（' + s.exam.cpm + '）' : '—', '檢定最佳'));
          global.LineChart(this.chartBox, s.daily.map((d) => d.d), [{ data: s.daily.map((d) => d.cpm), color: '#2563eb' }, { data: s.daily.map((d) => d.acc), color: '#16a34a' }], { empty: '還沒有練習紀錄' });
        }
        const rows = await global.Store.records({ uid: who, kind: this.kind, limit: 300 });
        this.rows = rows;
        this.table.innerHTML = '';
        if (!rows.length) { this.table.append(h('p', { class: 'muted' }, '沒有紀錄')); return; }
        this.table.append(h('table', { class: 'grid' },
          h('tr', {}, (who === '*' ? ['學員', '班級'] : []).concat(['時間', '種類', '項目', '正確', '錯誤', '時間', '字／分', '正確率', '分數／等級', '']).map((t) => h('th', {}, t))),
          rows.map((r) => h('tr', {}, who === '*' ? [h('td', {}, r.name || r.uid), h('td', {}, r.dept || '')] : null,
            h('td', {}, r.at), h('td', {}, KIND[r.kind] || r.kind), h('td', {}, r.title), h('td', { class: 'num' }, r.correct), h('td', { class: 'num' }, r.wrong),
            h('td', { class: 'num' }, global.fmtTime(r.seconds)), h('td', { class: 'num' }, r.cpm), h('td', { class: 'num' }, r.accuracy + '%'),
            h('td', {}, r.kind === 'exam' ? (r.grade + (r.passed ? ' ✔' : '')) : r.kind === 'game' ? r.score : ''),
            h('td', {}, (who === '' || P.can('RPT', 2)) ? h('button', { class: 'small ghost', title: '刪除這筆', onclick: async () => { if (await global.UI.confirm('刪除這筆成績？', '刪除')) { await global.Store.deleteRecord(r.id); this.load(); } } }, '🗑') : null)))));
      } catch (e) { this.table.innerHTML = ''; this.table.append(h('p', { class: 'err-msg' }, e.message)); }
    },
    async loadRank(kind, dept) {
      try {
        const r = await global.Store.ranking({ kind, days: 30, dept });
        this.rank.innerHTML = '';
        const ks = h('select', { onchange: (e) => this.loadRank(e.target.value, dept) }, [['exam', '輸入檢定'], ['article', '文章練習'], ['char', '單字練習'], ['game', '遊戲']].map(([k, t]) => h('option', { value: k, selected: k === kind }, t)));
        const ds = h('select', { onchange: (e) => this.loadRank(kind, e.target.value) }, h('option', { value: '' }, P.can('RPT', 2) ? '全部班級' : '我的班級'), (r.depts || []).map((d) => h('option', { value: d, selected: d === dept }, d)));
        this.rank.append(h('div', { class: 'row-flex' }, ks, P.can('RPT', 2) ? ds : null),
          r.rows.length ? h('table', { class: 'grid' }, h('tr', {}, ['名次', '姓名', '班級', '最佳字／分', kind === 'game' ? '最高分' : '平均正確率', '次數'].map((t) => h('th', {}, t))),
            r.rows.map((x, i) => h('tr', { class: P.user && x.uid === P.user.uid ? 'me' : '' }, h('td', {}, ['🥇', '🥈', '🥉'][i] || i + 1), h('td', {}, x.name), h('td', {}, x.dept), h('td', { class: 'num' }, x.cpm), h('td', { class: 'num' }, kind === 'game' ? x.score : x.acc + '%'), h('td', { class: 'num' }, x.n))))
            : h('p', { class: 'muted' }, '近 30 天沒有資料'));
      } catch (e) { this.rank.innerHTML = ''; this.rank.append(h('p', { class: 'muted' }, e.message)); }
    },
    async csv() {
      const rows = this.rows || [];
      const head = ['時間', '帳號', '姓名', '班級', '種類', '項目', '題目字數', '正確', '錯誤', '秒數', '每分鐘字數', '正確率', '分數', '等級'];
      const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const text = [head.join(',')].concat(rows.map((r) => [r.at, r.uid, r.name, r.dept, KIND[r.kind] || r.kind, r.title, r.total, r.correct, r.wrong, r.seconds, r.cpm, r.accuracy, r.score, r.grade].map(esc).join(','))).join('\r\n');
      const p = await global.Platform.saveText(text, '倉頡成績.csv');
      global.UI.toast('已匯出：' + p, 'ok');
    },
  };
  function kpi(v, t) { return h('div', { class: 'kpi' }, h('b', {}, v), h('small', {}, t)); }
  global.App.register('report', Page);
})(window);
