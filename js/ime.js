/* 倉頡輸入法（網頁版，自己處理按鍵，不需要安裝系統輸入法）。
 *
 * 用法：
 *   const ime = new CangjieIME({ onCommit: (text) => …, onChange: (state) => … });
 *   ime.key(e)            把 keydown 事件交給輸入法；回傳 true 表示輸入法處理掉了（呼叫端要 preventDefault）
 *   ime.press('a')        虛擬鍵盤／遊戲手把送字母
 *   ime.attach(textarea)  直接接到輸入框（輸入板、遊戲的聊天框都可以）
 *
 * 功能：中／英切換（Shift）、全形／半形標點切換（Ctrl＋.）、中文模式下標點直接變全形、「」成對、
 *       候選字 1～9 選字／空白鍵選第一個、- = 翻頁、難（X）選第二字、重（Z）打符號、速成模式、聯想詞、
 *       唯一候選字自動送出（快打）。
 */
(function (global) {
  'use strict';
  const CJ = global.CJ;
  const PAGE = 9;

  class CangjieIME {
    constructor(opt = {}) {
      this.opt = Object.assign({ quick: false, follow: true, express: false, maxLen: 5 }, opt);
      this.chinese = true;        // 中文模式
      this.fullPunct = true;      // 全形標點
      this.code = '';
      this.cands = [];
      this.page = 0;
      this.followMode = false;    // 目前候選是「聯想詞」
      this.pairs = {};            // 成對標點：下一次要輸出哪一個
      this._shiftAlone = false;
    }
    get state() {
      return { chinese: this.chinese, fullPunct: this.fullPunct, code: this.code, names: CJ.names(this.code),
        cands: this.cands.slice(this.page * PAGE, this.page * PAGE + PAGE), page: this.page,
        pages: Math.max(1, Math.ceil(this.cands.length / PAGE)), follow: this.followMode, quick: this.opt.quick };
    }
    _changed() { if (this.opt.onChange) this.opt.onChange(this.state); }
    _commit(text, fromCand) {
      if (!text) return;
      this.code = ''; this.cands = []; this.page = 0; this.followMode = false;
      if (this.opt.onCommit) this.opt.onCommit(text);
      // 聯想詞：送出一個中文字後，列出可以接的詞
      if (fromCand && this.opt.follow && text.length === 1 && CJ.isHan(text)) {
        const f = CJ.follow(text);
        if (f.length) { this.cands = f; this.followMode = true; }
      }
      this._changed();
    }
    _refresh() {
      this.page = 0; this.followMode = false;
      if (!this.code) { this.cands = []; return this._changed(); }
      let list = this.opt.quick ? CJ.quickLookup(this.code) : CJ.lookup(this.code);
      if (!this.opt.quick && this.code[0] !== 'x' && this.code[0] !== 'z') {
        // 碼表順序優先；同碼的字已經是官方順序，不再重排
        list = list.slice();
      }
      this.cands = list;
      if (this.opt.express && list.length === 1 && this.code.length >= 2) return this._commit(list[0], true);
      this._changed();
    }
    reset() { this.code = ''; this.cands = []; this.page = 0; this.followMode = false; this._changed(); }
    toggleChinese(v) { this.chinese = v === undefined ? !this.chinese : !!v; this.reset(); }
    togglePunct(v) { this.fullPunct = v === undefined ? !this.fullPunct : !!v; this._changed(); }
    setQuick(v) { this.opt.quick = !!v; this.reset(); }

    /** 選第 i 個候選字（目前這一頁） */
    pick(i) {
      const c = this.cands[this.page * PAGE + i];
      if (c === undefined) return false;
      this._commit(c, !this.followMode);
      return true;
    }
    /** 虛擬鍵盤／遊戲：送一個按鍵名稱（'a'～'z'、'Space'、'Backspace'、'Enter'、'Escape'、'1'～'9'、標點） */
    press(k) {
      return this.key({ key: k, code: '', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, type: 'keydown', virtual: true });
    }
    /** 處理 keydown，回傳 true＝已處理（呼叫端要 preventDefault） */
    key(e) {
      if (e.isComposing || e.keyCode === 229) {           // 系統輸入法（例如 Windows 的倉頡）還開著
        if (this.opt.onSystemIme) this.opt.onSystemIme();
        return false;
      }
      const k = e.key;
      if (e.type === 'keyup') {
        if (k === 'Shift' && this._shiftAlone) { this.toggleChinese(); this._shiftAlone = false; return true; }
        return false;
      }
      if (k === 'Shift') { this._shiftAlone = !e.repeat; return false; }
      this._shiftAlone = false;
      if ((e.ctrlKey || e.metaKey) && (k === '.' || k === '。')) { this.togglePunct(); return true; }
      if (e.ctrlKey || e.metaKey || e.altKey) return false;

      if (!this.chinese) return false;                  // 英文模式：交給輸入框自己處理
      const lower = k.length === 1 ? k.toLowerCase() : k;
      const composing = !!this.code;
      if (k.length === 1 && /[a-z]/i.test(k) && !e.shiftKey) {
        if (this.followMode) { this.cands = []; this.followMode = false; }
        if (this.code.length >= (this.opt.quick ? 2 : (this.code[0] === 'z' ? 6 : this.opt.maxLen))) return true;
        this.code += lower;
        this._refresh();
        return true;
      }
      if (k.length === 1 && /[A-Z]/.test(k) && e.shiftKey) {     // Shift＋字母：輸出英文字母
        if (composing) this._commitFirst();
        this._commit(k, false);
        return true;
      }
      if (this.cands.length && /^[1-9]$/.test(k)) { return this.pick(Number(k) - 1) || true; }
      if (k === ' ' || k === 'Space') {
        if (this.cands.length) { this.pick(0); return true; }
        if (composing) { this._flash(); return true; }
        if (this.followMode) { this.reset(); }
        if (this.fullPunct && !e.virtual) return false;      // 一般空白交給輸入框
        if (e.virtual) { this._commit(' ', false); return true; }
        return false;
      }
      if (k === 'Backspace') {
        if (this.followMode) { this.reset(); return false; }
        if (!composing) return false;
        this.code = this.code.slice(0, -1);
        this._refresh();
        return true;
      }
      if (k === 'Escape') { if (composing || this.cands.length) { this.reset(); return true; } return false; }
      if (k === 'Enter') {
        if (composing) { const c = this.code; this.reset(); this._commit(c, false); return true; }   // 送出英文字母
        if (this.followMode) this.reset();
        return false;
      }
      if (this.cands.length > PAGE && (k === '=' || k === 'PageDown' || k === 'ArrowDown')) {
        if ((this.page + 1) * PAGE < this.cands.length) this.page++;
        this._changed(); return true;
      }
      if (this.cands.length > PAGE && (k === '-' || k === 'PageUp' || k === 'ArrowUp')) {
        if (this.page > 0) this.page--;
        this._changed(); return true;
      }
      if (k.length === 1 && CJ.PUNCT[k] !== undefined) {
        if (composing) this._commitFirst();
        else if (this.followMode) this.reset();
        if (!this.fullPunct) { this._commit(k, false); return true; }
        let p = CJ.PUNCT[k];
        if (p.length === 2 && p !== '——' && p !== '……') {     // “” ‘’ 成對交替
          const n = this.pairs[k] || 0;
          p = p[n % 2];
          this.pairs[k] = n + 1;
        }
        this._commit(p, false);
        return true;
      }
      if (k.length === 1 && /[0-9]/.test(k)) {
        if (composing) this._commitFirst();
        this._commit(this.fullPunct ? String.fromCharCode(k.charCodeAt(0) + 0xFEE0) : k, false);
        return true;
      }
      return composing;
    }
    _commitFirst() { if (this.cands.length && !this.followMode) this.pick(0); else this.reset(); }
    _flash() { if (this.opt.onError) this.opt.onError(this.code); }

    /** 直接接到 input／textarea：在游標位置插入文字 */
    attach(el, opt = {}) {
      const ime = this;
      const prev = this.opt.onCommit;
      this.opt.onCommit = (t) => {
        const s = el.selectionStart, e2 = el.selectionEnd;
        el.setRangeText(t, s, e2, 'end');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        if (prev) prev(t);
      };
      const down = (e) => { if (ime.key(e)) { e.preventDefault(); e.stopPropagation(); } };
      const up = (e) => { if (ime.key(e)) e.preventDefault(); };
      el.addEventListener('keydown', down);
      el.addEventListener('keyup', up);
      el.addEventListener('blur', () => { if (!opt.keepOnBlur) ime.reset(); });
      return () => { el.removeEventListener('keydown', down); el.removeEventListener('keyup', up); };
    }
  }

  global.CangjieIME = CangjieIME;
})(typeof window !== 'undefined' ? window : globalThis);
