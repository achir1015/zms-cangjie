/* 中文輸入檢定：選試卷 → 計時測驗（不顯示提示）→ 淨字數、每分鐘字數、等級 → 成績單（可列印）。
 * 規則（時間、錯字扣分、等級門檻）可在「系統 → 檢定規則」修改；內建試卷是虛擬試題，學習與測試用。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const P = global.Platform;

  function gradeOf(rule, cpm) {
    let g = '';
    for (const l of rule.levels.slice().sort((a, b) => a.cpm - b.cpm)) if (cpm >= l.cpm) g = l.name;
    return g || '未達' + rule.levels[0].name;
  }
  function passed(rule, cpm) {
    const p = rule.levels.find((l) => l.name === rule.pass) || rule.levels[0];
    return cpm >= p.cpm;
  }

  const Page = {
    async render(main) {
      this.main = main;
      this.rule = await global.Store.examRule();
      this.menu();
    },
    async menu() {
      this.leave();
      const m = this.main, r = this.rule;
      m.innerHTML = '';
      const papers = await global.Store.articles('exam');
      m.append(h('div', { class: 'card' }, h('h2', {}, '📝 中文輸入檢定'),
        h('p', {}, '測驗時間 ', h('b', {}, r.minutes + ' 分鐘'), '，錯一字扣 ', h('b', {}, r.penalty + ' 字'), '。成績＝（正確字數 − 錯字 × ', r.penalty, '）÷ 規定分鐘（整份提早打完才以實際時間計算），及格等級：', h('b', {}, r.pass), '。'),
        h('table', { class: 'grid small' }, h('tr', {}, h('th', {}, '等級'), r.levels.map((l) => h('td', {}, l.name))), h('tr', {}, h('th', {}, '每分鐘淨字數'), r.levels.map((l) => h('td', {}, '≥ ' + l.cpm)))),
        h('p', { class: 'hint' }, '測驗中不顯示字碼提示；標點符號要打（中文模式直接按 , . [ ] 就是全形標點）。可以用退格鍵修改。時間到或打完自動交卷。內建試卷為本系統自編的虛擬試題，供學習與模擬測驗使用，不是官方考題。'),
        P.can('EXAM', 2) ? h('button', { onclick: () => global.App.go('admin', 'exam') }, '⚙️ 修改檢定規則') : null),
      h('div', { class: 'lesson-grid' }, papers.map((a) => h('button', { class: 'lesson-card', onclick: () => this.start(a) }, h('b', {}, a.title), h('small', {}, (a.level || '') + '　' + a.chars + ' 字' + (a.custom ? '　（自訂試卷）' : ''))))));
    },
    async start(a0) {
      const a = await global.Store.article(a0);
      const ok = await global.UI.confirm('試卷：「' + a.title + '」\n時間 ' + this.rule.minutes + ' 分鐘，按下開始後，打第一個字時開始計時。準備好了嗎？', '開始測驗', '中文輸入檢定');
      if (!ok) return;
      this.leave();
      const m = this.main, r = this.rule;
      m.innerHTML = '';
      const box = h('div', { class: 'drill-wrap exam' });
      m.append(h('div', { class: 'run-bar' }, h('h2', {}, '檢定中：' + a.title), h('span', { class: 'grow' }),
        h('button', { onclick: () => { if (this.drill) this.drill.finish(); } }, '交卷')), box);
      this.drill = new global.TextDrill(box, a.body, { hints: false, punct: 'type', limit: r.minutes * 60, penalty: r.penalty, perLine: 20, exam: true,
        onFinish: (res) => this.done(a, res) });
    },
    async done(a, res) {
      const r = this.rule;
      // 整份打完才以實際時間計算（最少算 1 分鐘）；時間到或沒打完就交卷，一律以規定時間計算，避免打幾個字就交卷衝高速度
      const complete = !res.timeUp && res.typed >= res.total;
      const mins = complete ? Math.max(res.seconds, 60) / 60 : r.minutes;
      const net = Math.max(0, res.correct - res.wrong * r.penalty);
      const cpm = +(net / mins).toFixed(1);
      const grade = gradeOf(r, cpm), pass = passed(r, cpm);
      const rec = { kind: 'exam', item: String(a.id), title: a.title, total: res.total, correct: res.correct, wrong: res.wrong, seconds: res.seconds, cpm, accuracy: res.accuracy, score: net, grade, passed: pass, chars: res.chars, detail: { minutes: r.minutes, penalty: r.penalty, timeUp: res.timeUp, complete } };
      try { await global.Store.saveRecord(rec); } catch (e) { global.UI.toast('成績沒有存到：' + e.message, 'err'); }
      this.certificate(a, rec);
    },
    certificate(a, rec) {
      const who = P.user ? P.user.name : '練習者';
      const org = (P.state && P.state.company && P.state.company.name) || '資料助秘倉頡輸入與教學';
      const d = new Date();
      const cert = h('div', { class: 'cert' },
        h('div', { class: 'cert-in' },
          h('h1', {}, '中文輸入（倉頡）檢定成績單'),
          h('p', { class: 'cert-sub' }, '模擬測驗　' + org),
          h('table', { class: 'cert-t' },
            h('tr', {}, h('th', {}, '姓名'), h('td', {}, who), h('th', {}, '日期'), h('td', {}, d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate())),
            h('tr', {}, h('th', {}, '試卷'), h('td', { colspan: 3 }, a.title)),
            h('tr', {}, h('th', {}, '正確字數'), h('td', {}, rec.correct), h('th', {}, '錯誤字數'), h('td', {}, rec.wrong)),
            h('tr', {}, h('th', {}, '淨字數'), h('td', {}, rec.score), h('th', {}, '使用時間'), h('td', {}, global.fmtTime(rec.seconds))),
            h('tr', {}, h('th', {}, '每分鐘淨字數'), h('td', { class: 'big' }, rec.cpm), h('th', {}, '等級'), h('td', { class: 'big ' + (rec.passed ? 'pass' : 'fail') }, rec.grade + (rec.passed ? '（及格）' : '（未及格）')))),
          h('p', { class: 'cert-note' }, '本成績單為「資料助秘倉頡輸入與教學」模擬測驗結果，供學習參考，不代表任何官方證照。')));
      global.UI.dialog({ title: '檢定結果', width: '720px', body: cert, buttons: [
        { text: '🖨 列印成績單', onclick: () => { document.body.classList.add('print-cert'); const c = cert.cloneNode(true); c.id = 'printCert'; document.body.append(c); setTimeout(() => { global.print(); c.remove(); document.body.classList.remove('print-cert'); }, 50); return false; } },
        { text: '回到檢定', cls: 'primary', onclick: () => this.menu() }] });
    },
    leave() { if (this.drill) { this.drill.destroy(); this.drill = null; } },
  };
  global.App.register('exam', Page);
})(window);
