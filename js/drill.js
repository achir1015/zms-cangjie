/* 打字練習核心（練習、文章、標點、檢定共用）。
 *
 * TextDrill：上面一行原稿、下面一行自己打的字（和中文輸入檢定的畫面一樣），打對綠色、打錯紅色。
 *   標點模式（使用者的第一個需求「中文輸入與練習中的標點符號互相切換」）：
 *     type  標點要自己打（中文模式下按 , . [ ] 直接是全形標點，不用切換輸入法）
 *     skip  標點自動帶過，只練中文字
 *   halfOk：半形標點也算對。
 * KeyDrill：看到字根按對應的字母鍵（字根鍵位練習）。
 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const CJ = global.CJ;

  function fmtTime(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  class TextDrill {
    constructor(box, target, opt = {}) {
      this.box = box;
      this.target = Array.from(target.replace(/\r/g, '').replace(/\n+/g, ''));
      this.opt = Object.assign({ hints: true, punct: 'type', halfOk: false, limit: 0, perLine: 20, keyboard: true, title: '', exam: false, quick: false }, opt);
      this.typed = [];          // 打出來的字
      this.auto = new Set();    // 自動帶過的標點位置
      this.stats = {};          // 字 → [對, 錯]
      this.t0 = 0; this.done = false; this.paused = false;
      this.ime = new global.CangjieIME({
        quick: this.opt.quick, follow: false,
        onCommit: (t) => this._input(t),
        onChange: () => this._renderIme(),
        onError: () => { if (this.kb) this.kb.flash('Space', false); },
        onSystemIme: () => this._sysIme(),
      });
      this._build();
    }
    _build() {
      const o = this.opt;
      this.box.innerHTML = '';
      this.box.classList.add('drill');
      this.head = h('div', { class: 'drill-head' });
      this.paper = h('div', { class: 'paper', tabindex: '0', 'aria-label': '打字區：點這裡後開始打字' });
      this.hintBox = h('div', { class: 'drill-hint' });
      this.imeBox = h('div', { class: 'drill-ime' });
      this.kbBox = h('div', { class: 'drill-kb' });
      this.box.append(this.head, this.paper, h('div', { class: 'drill-mid' }, this.hintBox, this.imeBox), this.kbBox);
      if (o.keyboard) {
        this.kb = new global.Keyboard3D(this.kbBox, { onKey: (k) => { this.paper.focus(); this._key({ key: k, type: 'keydown', virtual: true, shiftKey: false }); }, dwell: o.dwell || 0 });
        this._unfollow = this.kb.followPhysical(this.paper);
      }
      this.paper.addEventListener('keydown', (e) => this._key(e));
      this.paper.addEventListener('keyup', (e) => { if (this.ime.key(e)) e.preventDefault(); });
      this.paper.addEventListener('focus', () => this.box.classList.add('focused'));
      this.paper.addEventListener('blur', () => this.box.classList.remove('focused'));
      this.timer = setInterval(() => this._tick(), 250);
      this._skipPunct();
      this.render();
      setTimeout(() => this.paper.focus(), 50);
    }
    destroy() { clearInterval(this.timer); if (this._unfollow) this._unfollow(); this.done = true; }
    focus() { this.paper.focus(); }

    _sysIme() {
      if (this._warned) return;
      this._warned = true;
      global.UI.toast('偵測到電腦的中文輸入法還開著。請先按一下 Shift（或 Win＋空白鍵）切到「英數」，本系統自己會變成倉頡。', 'err');
      setTimeout(() => (this._warned = false), 8000);
    }
    _key(e) {
      if (this.done || this.paused) return;
      if (e.key === 'Backspace' && !this.ime.code && !e.virtual) {
        e.preventDefault && e.preventDefault();
        this._back(); return;
      }
      if (e.key === 'Backspace' && !this.ime.code && e.virtual) { this._back(); return; }
      if (e.key === 'Tab') return;
      if (this.ime.key(e)) {
        if (e.preventDefault) e.preventDefault();
        if (!this.t0 && this.ime.code) this.t0 = performance.now();
        if (this.kb && !e.virtual && e.key && e.key.length === 1) {
          const exp = this._expectKey();
          if (exp && /[a-z]/i.test(e.key)) this.kb.flash(e.key.toLowerCase(), e.key.toLowerCase() === exp);
        }
      }
    }
    _back() {
      while (this.typed.length && this.auto.has(this.typed.length - 1)) { this.auto.delete(this.typed.length - 1); this.typed.pop(); }
      if (this.typed.length) this.typed.pop();
      while (this.typed.length && this.auto.has(this.typed.length - 1)) { this.auto.delete(this.typed.length - 1); this.typed.pop(); }
      this.render();
    }
    _same(a, b) {
      if (a === b) return true;
      if (this.opt.halfOk && CJ.HALF[b] && (CJ.HALF[b] === a || CJ.HALF[a] === CJ.HALF[b])) return true;
      if (this.opt.halfOk && CJ.HALF[a] === b) return true;
      return false;
    }
    _input(text) {
      if (this.done) return;
      if (!this.t0) this.t0 = performance.now();
      for (const ch of Array.from(text)) {
        if (this.typed.length >= this.target.length) break;
        if (ch === ' ' || ch === '　') continue;
        const want = this.target[this.typed.length];
        const ok = this._same(ch, want);
        const s = this.stats[want] || (this.stats[want] = [0, 0]);
        s[ok ? 0 : 1]++;
        this.typed.push(ch);
        if (!ok && this.opt.onMiss) this.opt.onMiss(want, ch);
        this._skipPunct();
      }
      if (this.typed.length >= this.target.length) this.finish();
      else this.render();
    }
    _skipPunct() {
      const skip = (ch) => /\s/.test(ch) || (this.opt.punct === 'skip' && !CJ.isHan(ch) && !CJ.has(ch));
      while (this.typed.length < this.target.length && skip(this.target[this.typed.length])) {
        this.auto.add(this.typed.length);
        this.typed.push(this.target[this.typed.length]);
      }
    }
    /** 下一個要按的字母鍵（提示用） */
    _expectKey() {
      const want = this.target[this.typed.length];
      if (!want) return '';
      const code = this.opt.quick ? CJ.quick(want) : CJ.code(want);
      if (!code) { const p = CJ.punctKey(want); return p ? p.key : ''; }
      const c = this.ime.code;
      if (c && !code.startsWith(c) && !('x' + code).startsWith(c)) return 'Backspace';
      if (c.length >= code.length) return ' ';
      return code[c.length];
    }
    get result() {
      let correct = 0, wrong = 0;
      this.typed.forEach((ch, i) => { if (this.auto.has(i)) return; if (this._same(ch, this.target[i])) correct++; else wrong++; });
      const secs = this.t0 ? ((this.endT || performance.now()) - this.t0) / 1000 : 0;
      const mins = Math.max(secs, 10) / 60;   // 最少以 10 秒計，避免只打幾個字時速度失真
      const pen = this.opt.penalty === undefined ? 0 : this.opt.penalty;
      const net = Math.max(0, correct - wrong * pen);
      return { total: this.target.length - this.auto.size, typed: this.typed.length - this.auto.size, correct, wrong, seconds: Math.round(secs),
        cpm: +(net / mins).toFixed(1), rawCpm: +(correct / mins).toFixed(1), net, accuracy: correct + wrong ? +(100 * correct / (correct + wrong)).toFixed(1) : 0,
        chars: this.stats };
    }
    _tick() {
      if (!this.t0 || this.done) return;
      const secs = (performance.now() - this.t0) / 1000;
      if (this.opt.limit && secs >= this.opt.limit) return this.finish(true);
      this._renderHead();
    }
    finish(timeUp) {
      if (this.done) return;
      this.done = true;
      this.endT = this.opt.limit && this.t0 ? Math.min(performance.now(), this.t0 + this.opt.limit * 1000) : performance.now();
      clearInterval(this.timer);
      this.render();
      const r = this.result;
      r.timeUp = !!timeUp;
      if (this.opt.onFinish) this.opt.onFinish(r);
    }

    // ---------------------------------------------------------------- 畫面
    _renderHead() {
      const r = this.result;
      const secs = this.t0 ? ((this.endT || performance.now()) - this.t0) / 1000 : 0;
      const tm = this.opt.limit ? '剩下 ' + fmtTime(this.opt.limit - secs) : '時間 ' + fmtTime(secs);
      this.head.innerHTML = '';
      this.head.append(
        h('span', { class: 'chip big' }, '⏱ ' + tm),
        h('span', { class: 'chip' }, '速度 ', h('b', {}, r.cpm), ' 字／分'),
        h('span', { class: 'chip' }, '正確率 ', h('b', {}, r.accuracy + '%')),
        h('span', { class: 'chip' }, '進度 ', h('b', {}, r.typed + '／' + r.total)),
        h('span', { class: 'chip ' + (r.wrong ? 'bad' : '') }, '錯字 ', h('b', {}, r.wrong)),
        h('span', { class: 'grow' }),
        h('span', { class: 'mode ' + (this.ime.chinese ? 'zh' : 'en'), title: '按 Shift 切換' }, this.ime.chinese ? '中' : '英'),
        h('span', { class: 'mode', title: '按 Ctrl＋句點 切換' }, this.ime.fullPunct ? '全形標點' : '半形標點'),
        this.opt.punct === 'skip' ? h('span', { class: 'mode' }, '標點自動帶過') : '');
    }
    render() {
      this._renderHead();
      const per = this.opt.perLine;
      const cur = this.typed.length;
      this.paper.innerHTML = '';
      const lines = Math.ceil(this.target.length / per);
      const curLine = Math.floor(cur / per);
      const from = Math.max(0, Math.min(curLine - 1, lines - 4));
      for (let L = from; L < Math.min(lines, from + 4); L++) {
        const tRow = h('div', { class: 'row t' }), iRow = h('div', { class: 'row i' });
        for (let i = L * per; i < Math.min(this.target.length, (L + 1) * per); i++) {
          const want = this.target[i];
          const got = this.typed[i];
          const cls = i < cur ? (this.auto.has(i) ? 'auto' : this._same(got, want) ? 'ok' : 'bad') : i === cur ? 'cur' : '';
          tRow.append(h('span', { class: 'c ' + cls }, want));
          iRow.append(h('span', { class: 'c ' + cls }, i < cur ? got : i === cur ? (this.ime.code ? CJ.names(this.ime.code).slice(-1) : '｜') : ''));
        }
        this.paper.append(h('div', { class: 'pair' + (L === curLine ? ' now' : '') }, tRow, iRow));
      }
      this._renderHint();
      this._renderIme();
    }
    _renderHint() {
      const want = this.target[this.typed.length];
      this.hintBox.innerHTML = '';
      if (!want) { this.hintBox.append(h('div', { class: 'big-ch done' }, '🎉')); return; }
      if (!this.opt.hints) { this.hintBox.append(h('div', { class: 'big-ch' }, want), h('div', { class: 'muted' }, '檢定中不顯示字碼提示')); return; }
      const code = this.opt.quick ? CJ.quick(want) : CJ.code(want);
      const box = h('div', { class: 'big-ch' }, want);
      if (code) {
        const pos = this.opt.quick ? CJ.quickLookup(code).indexOf(want) : CJ.position(want);
        this.hintBox.append(box, h('div', { class: 'code-row' }, Array.from(code).map((c, i) => h('span', { class: 'root ' + global.Keyboard3D.GROUP[c] + (i < this.ime.code.length ? ' typed' : '') }, h('b', {}, CJ.NAME[c]), h('i', {}, c.toUpperCase())))),
          pos > 0 ? h('div', { class: 'tip' }, '同碼字：打完後按 ', h('b', {}, String(pos + 1)), ' 選字' + (pos === 1 && !this.opt.quick ? '，或前面加「難」(X)' : '')) : h('div', { class: 'tip' }, '打完按空白鍵送出'));
      } else {
        const p = CJ.punctKey(want);
        this.hintBox.append(box, h('div', { class: 'tip' }, p ? '標點：' + p.how : '這個符號可以略過（按空白）'));
      }
      if (this.kb) this.kb.hint([this._expectKey()].filter(Boolean));
    }
    _renderIme() {
      const s = this.ime.state;
      this.imeBox.innerHTML = '';
      this.imeBox.append(h('div', { class: 'comp' }, s.code ? h('span', {}, h('b', {}, s.names), ' ', h('small', {}, s.code.toUpperCase())) : h('span', { class: 'muted' }, this.ime.chinese ? '輸入字根…' : '英文模式（按 Shift 回到中文）')),
        h('div', { class: 'cands' }, s.cands.map((c, i) => h('button', { class: 'cand', onmousedown: (e) => { e.preventDefault(); this.ime.pick(i); } }, h('small', {}, i + 1), c)),
          s.pages > 1 ? h('small', { class: 'muted' }, ' ' + (s.page + 1) + '/' + s.pages + '（- = 翻頁）') : null));
      if (this.kb && this.opt.hints) this.kb.hint([this._expectKey()].filter(Boolean));
      if (this.typed.length === this.target.length) return;
      // 在輸入列顯示打到一半的字根
      const cur = this.paper.querySelector('.row.i .c.cur');
      if (cur) cur.textContent = s.code ? CJ.NAME[s.code[s.code.length - 1]] : '｜';
    }
  }

  /** 字根鍵位練習：畫面出現字根，按對應的鍵。 */
  class KeyDrill {
    constructor(box, keys, opt = {}) {
      this.box = box; this.keys = keys; this.opt = Object.assign({ count: 40, names: true }, opt);
      this.seq = [];
      for (let i = 0; i < this.opt.count; i++) {
        let k; do { k = keys[Math.floor(Math.random() * keys.length)]; } while (this.seq.length && k === this.seq[this.seq.length - 1] && keys.length > 1);
        this.seq.push(k);
      }
      this.i = 0; this.wrong = 0; this.t0 = 0; this.stats = {}; this.done = false;
      box.innerHTML = '';
      box.classList.add('keydrill');
      this.head = h('div', { class: 'drill-head' });
      this.stage = h('div', { class: 'kd-stage', tabindex: '0' });
      this.kbBox = h('div');
      box.append(this.head, this.stage, this.kbBox);
      this.kb = new global.Keyboard3D(this.kbBox, { names: this.opt.names, extra: false, onKey: (k) => this._press(k), dwell: opt.dwell || 0 });
      this.stage.addEventListener('keydown', (e) => {
        if (e.isComposing || e.keyCode === 229) { global.UI.toast('請先把電腦輸入法切到英數（按 Shift）', 'err'); return; }
        if (e.key.length === 1 && /[a-z]/i.test(e.key)) { e.preventDefault(); this.kb.down(e.key.toLowerCase()); this._press(e.key.toLowerCase(), true); }
      });
      this.stage.addEventListener('keyup', (e) => this.kb.up(e.key.toLowerCase()));
      this.timer = setInterval(() => this._head(), 300);
      this.render();
      setTimeout(() => this.stage.focus(), 50);
    }
    destroy() { clearInterval(this.timer); this.done = true; }
    focus() { this.stage.focus(); }
    _press(k, physical) {
      if (this.done) return;
      if (!this.t0) this.t0 = performance.now();
      const want = this.seq[this.i];
      const ok = k === want;
      const name = CJ.NAME[want];
      const s = this.stats[name] || (this.stats[name] = [0, 0]);
      s[ok ? 0 : 1]++;
      this.kb.flash(k, ok);
      if (physical) setTimeout(() => this.kb.up(k), 120);
      if (!ok) { this.wrong++; this.stage.classList.remove('shake'); void this.stage.offsetWidth; this.stage.classList.add('shake'); this._head(); return; }
      this.i++;
      if (this.i >= this.seq.length) return this.finish();
      this.render();
    }
    get result() {
      const secs = this.t0 ? ((this.endT || performance.now()) - this.t0) / 1000 : 0;
      return { total: this.seq.length, correct: this.i, wrong: this.wrong, seconds: Math.round(secs), cpm: +(this.i / Math.max(1, secs) * 60).toFixed(1),
        accuracy: this.i + this.wrong ? +(100 * this.i / (this.i + this.wrong)).toFixed(1) : 0, chars: this.stats };
    }
    _head() {
      const r = this.result;
      this.head.innerHTML = '';
      this.head.append(h('span', { class: 'chip big' }, '⏱ ' + fmtTime(r.seconds)), h('span', { class: 'chip' }, '速度 ', h('b', {}, r.cpm), ' 鍵／分'),
        h('span', { class: 'chip' }, '正確率 ', h('b', {}, r.accuracy + '%')), h('span', { class: 'chip' }, '進度 ', h('b', {}, this.i + '／' + this.seq.length)));
    }
    render() {
      this._head();
      const want = this.seq[this.i];
      this.stage.innerHTML = '';
      const next = this.seq.slice(this.i + 1, this.i + 6).map((k) => h('span', { class: 'kd-next' }, CJ.NAME[k]));
      this.stage.append(h('div', { class: 'kd-row' }, h('span', { class: 'kd-cur ' + global.Keyboard3D.GROUP[want] }, CJ.NAME[want]), next),
        h('div', { class: 'muted' }, this.opt.names ? '按「' + CJ.NAME[want] + '」這個鍵（' + want.toUpperCase() + '）' : '按出這個字根對應的鍵（鍵盤上的字根名稱已隱藏）'));
      this.kb.hint(this.opt.names ? [want] : []);
    }
    finish() {
      this.done = true; this.endT = performance.now(); clearInterval(this.timer);
      this._head(); this.kb.hint([]);
      if (this.opt.onFinish) this.opt.onFinish(this.result);
    }
  }

  global.TextDrill = TextDrill;
  global.KeyDrill = KeyDrill;
  global.fmtTime = fmtTime;
})(window);
