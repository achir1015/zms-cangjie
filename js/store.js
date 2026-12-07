/* 資料存取：電腦版 → 程式核心（MariaDB，有帳號與權限）；線上版／手機版 → 這台裝置的 localStorage。
 * 畫面只呼叫 Store.*，不用管現在是哪一種版本。 */
(function (global) {
  'use strict';
  const P = global.Platform;
  const C = global.CJ_CONTENT;
  const LS = 'zms-cangjie.v1';
  const DEFAULT_RULE = { minutes: 10, penalty: 1, pass: '初級', levels: [
    { name: '入門', cpm: 10 }, { name: '初級', cpm: 20 }, { name: '中級', cpm: 35 }, { name: '高級', cpm: 50 }, { name: '專業', cpm: 70 }] };

  function load() {
    try { return Object.assign({ records: [], chars: {}, pref: {}, articles: [], rule: null, seq: 1 }, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { return { records: [], chars: {}, pref: {}, articles: [], rule: null, seq: 1 }; }
  }
  function save(d) {
    if (d.records.length > 3000) d.records = d.records.slice(-3000);
    try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) { /* 空間滿了：只保留最近 1000 筆 */ d.records = d.records.slice(-1000); localStorage.setItem(LS, JSON.stringify(d)); }
  }
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (t) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  const S = {};
  S.local = () => !P.desktop;

  /** 存一筆成績：{kind, item, title, total, correct, wrong, seconds, cpm, accuracy, score, grade, passed, detail, chars:{字:[對,錯]}} */
  S.saveRecord = async function (r) {
    if (P.desktop) return P.api('record_save', r);
    const d = load();
    const rec = Object.assign({}, r, { id: d.seq++, uid: 'me', at: stamp(Date.now()) });
    delete rec.chars;
    d.records.push(rec);
    for (const [ch, hm] of Object.entries(r.chars || {})) {
      const c = d.chars[ch] || [0, 0];
      c[0] += hm[0]; c[1] += hm[1];
      d.chars[ch] = c;
    }
    save(d);
    return rec.id;
  };

  S.records = async function (o = {}) {
    if (P.desktop) return P.get('records', o);
    let rows = load().records.slice().reverse();
    if (o.kind) rows = rows.filter((r) => r.kind === o.kind);
    if (o.days) { const lim = stamp(Date.now() - o.days * 86400000); rows = rows.filter((r) => r.at >= lim); }
    return rows.slice(0, o.limit || 500).map((r) => Object.assign({ name: '我', dept: '' }, r));
  };

  S.summary = async function (uid) {
    if (P.desktop) return P.get('summary', uid ? { uid } : null);
    const rs = load().records;
    const best = {};
    let chars = 0, secs = 0;
    for (const r of rs) {
      chars += r.correct || 0; secs += r.seconds || 0;
      const b = best[r.kind] || { cpm: 0, score: 0 };
      b.cpm = Math.max(b.cpm, r.cpm || 0); b.score = Math.max(b.score, r.score || 0);
      best[r.kind] = b;
    }
    const exams = rs.filter((r) => r.kind === 'exam').sort((a, b) => b.cpm - a.cpm);
    const lim = stamp(Date.now() - 60 * 86400000);
    const byDay = {};
    for (const r of rs) {
      if (r.at < lim || !['char', 'word', 'article', 'exam'].includes(r.kind)) continue;
      const k = r.at.slice(0, 10);
      const x = byDay[k] || (byDay[k] = { n: 0, cpm: 0, acc: 0, secs: 0 });
      x.n++; x.cpm += r.cpm; x.acc += r.accuracy; x.secs += r.seconds;
    }
    const daily = Object.keys(byDay).sort().map((k) => ({ d: k.slice(5).replace('-', '/'), cpm: +(byDay[k].cpm / byDay[k].n).toFixed(1), acc: +(byDay[k].acc / byDay[k].n).toFixed(1), secs: byDay[k].secs }));
    return { count: rs.length, chars, seconds: secs, best, daily, exam: exams[0] ? { grade: exams[0].grade, cpm: exams[0].cpm, at: exams[0].at.slice(0, 10) } : null };
  };

  S.weak = async function () {
    if (P.desktop) return P.get('weak');
    const c = load().chars;
    return Object.keys(c).filter((k) => c[k][1] > 0).sort((a, b) => (c[b][1] / (c[b][0] + c[b][1])) - (c[a][1] / (c[a][0] + c[a][1])) || c[b][1] - c[a][1]).slice(0, 40);
  };

  S.deleteRecord = async function (id) {
    if (P.desktop) return P.api('record_delete', { id });
    const d = load(); d.records = d.records.filter((r) => r.id !== id); save(d);
  };

  S.ranking = async function (o) {
    if (P.desktop) return P.get('ranking', o);
    return { rows: [], depts: [] };
  };

  S.pref = async function (patch) {
    if (P.desktop && P.user) return patch ? P.api('pref', patch) : P.get('pref');
    const d = load();
    if (patch) { Object.assign(d.pref, patch); save(d); }
    return d.pref;
  };

  S.examRule = async function () {
    if (P.desktop) return (P.state && P.state.exam_rule) || P.get('exam_rule');
    return load().rule || DEFAULT_RULE;
  };
  S.saveExamRule = async function (rule) {
    if (P.desktop) { const r = await P.api('exam_rule', { rule }); if (P.state) P.state.exam_rule = r; return r; }
    const d = load(); d.rule = rule; save(d); return rule;
  };
  S.defaultRule = DEFAULT_RULE;

  /** 文章與試卷：內建（content.js）＋自訂（電腦版資料庫；線上版存在這台裝置） */
  S.articles = async function (kind) {
    const builtin = (kind === 'exam' ? C.exams : C.articles).map((a) => ({ id: a.id, kind, title: a.t, level: a.level, body: a.body, builtin: true, chars: a.body.length }));
    let custom = [];
    if (P.desktop) {
      if (P.can('ART', 1)) custom = (await P.get('articles', { kind })).map((a) => Object.assign(a, { custom: true }));
    } else {
      custom = load().articles.filter((a) => a.kind === kind).map((a) => Object.assign({ custom: true, mine: true, chars: a.body.length }, a));
    }
    return builtin.concat(custom);
  };
  S.article = async function (a) {
    if (a.body) return a;
    if (P.desktop) return P.get('article', { id: a.id });
    return load().articles.find((x) => x.id === a.id);
  };
  S.saveArticle = async function (a) {
    if (P.desktop) return (await P.api('article_save', a)).id;
    const d = load();
    if (a.id) { const i = d.articles.findIndex((x) => x.id === a.id); if (i >= 0) d.articles[i] = Object.assign(d.articles[i], a); }
    else { a.id = 'u' + Date.now(); d.articles.push(a); }
    save(d); return a.id;
  };
  S.deleteArticle = async function (id) {
    if (P.desktop) return P.api('article_delete', { id });
    const d = load(); d.articles = d.articles.filter((x) => x.id !== id); save(d);
  };

  /** 線上版的虛擬範例：產生 30 天逐漸進步的成績，給「成績」頁看圖表（可清除） */
  S.localDemo = function (on) {
    const d = load();
    d.records = d.records.filter((r) => !r.demo);
    if (on) {
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const kinds = [['char', 'c100', '常用字前 100'], ['word', 'w1', '常用詞語（前 200）'], ['article', 'a1', '春曉與靜夜思'], ['game', 'space3d', '3D 字雨太空戰']];
      for (let day = 30; day >= 0; day--) {
        if (rnd() < 0.3) continue;
        const k = kinds[Math.floor(rnd() * kinds.length)];
        const cpm = +(8 + (30 - day) * 0.8 + rnd() * 6).toFixed(1);
        const secs = 120 + Math.floor(rnd() * 180);
        const correct = Math.round(cpm * secs / 60), wrong = Math.round(correct * rnd() * 0.08);
        d.records.push({ id: d.seq++, uid: 'me', demo: 1, kind: k[0], item: k[1], title: k[2] + '（範例）', total: correct + wrong, correct, wrong, seconds: secs, cpm, accuracy: +(100 * correct / (correct + wrong)).toFixed(1), score: k[0] === 'game' ? correct * 10 : correct, at: stamp(Date.now() - day * 86400000) });
      }
      d.records.sort((a, b) => (a.at < b.at ? -1 : 1));
    }
    save(d);
  };
  S.hasLocalDemo = () => load().records.some((r) => r.demo);
  S.exportLocal = () => JSON.stringify(load());
  S.importLocal = (text) => { const d = JSON.parse(text); if (!Array.isArray(d.records)) throw new Error('不是本系統的備份檔'); save(Object.assign(load(), d)); };

  global.Store = S;
})(window);
