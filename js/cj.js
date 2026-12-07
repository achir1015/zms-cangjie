/* 倉頡引擎：查字碼、查字、字根名稱、候選字排序。
 * 資料來自 assets/data/cjdata.js（rime-cangjie 五代碼表；碼表順序＝重碼字候選順序）。
 * 電腦版、線上版、手機版、遊戲輸入工具包都用這一份。 */
(function (global) {
  'use strict';
  const D = global.CJ_DATA;
  const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
  const NAMES = '日月金木水火土竹戈十大中一弓人心手口尸廿山女田難卜重';
  const NAME = {};
  for (let i = 0; i < 26; i++) NAME[LETTERS[i]] = NAMES[i];

  const byCode = new Map();     // 'tw' → ['苗','曲']
  const primary = new Map();    // '苗' → 'tw'
  const allCodes = new Map();   // '曲' → ['tw','xtw']
  for (const line of D.codes.split('\n')) {
    const t = line.indexOf('\t');
    const code = line.slice(0, t);
    const chars = Array.from(line.slice(t + 1));
    byCode.set(code, chars);
    for (const ch of chars) {
      if (code[0] !== 'x' && code[0] !== 'z' && !primary.has(ch)) primary.set(ch, code);
      const a = allCodes.get(ch);
      if (a) a.push(code); else allCodes.set(ch, [code]);
    }
  }
  const freq = Array.from(D.freq);
  const rank = new Map(freq.map((c, i) => [c, i]));
  const words = D.words.split(' ');
  const wordsByFirst = new Map();
  for (const w of words) {
    const f = Array.from(w)[0];
    const a = wordsByFirst.get(f);
    if (a) { if (a.length < 30) a.push(w); } else wordsByFirst.set(f, [w]);
  }

  const CJ = {
    LETTERS, NAME,
    /** 倉頡碼 → 字根名稱：'oiar' → '人戈日口' */
    names(code) { return Array.from(code || '').map((c) => NAME[c] || c).join(''); },
    /** 字 → 倉頡碼（主要碼；查不到回傳 ''） */
    code(ch) { return primary.get(ch) || ''; },
    codes(ch) { return allCodes.get(ch) || []; },
    has(ch) { return primary.has(ch); },
    /** 倉頡碼 → 候選字（依碼表順序） */
    lookup(code) { return byCode.get(code) || []; },
    /** 速成（簡易）：取倉頡碼的第一碼和最後一碼。 */
    quick(ch) { const c = primary.get(ch); return c ? (c.length <= 2 ? c : c[0] + c[c.length - 1]) : ''; },
    quickLookup(code) {
      if (!code || code.length > 2) return [];
      const out = [];
      for (const ch of freq) { if (CJ.quick(ch) === code) out.push(ch); if (out.length >= 60) break; }
      return out;
    },
    /** 這個字在碼表裡是第幾個候選字（0＝第一個；1＝要按「難」或選第二個） */
    position(ch) { const c = primary.get(ch); return c ? (byCode.get(c) || []).indexOf(ch) : -1; },
    /** 常用字（依詞頻排序） */
    freq, rank: (ch) => (rank.has(ch) ? rank.get(ch) : 99999),
    words,
    /** 聯想詞：輸入「中」之後可以接的詞（中國、中文…） */
    follow(ch) { return (wordsByFirst.get(ch) || []).map((w) => w.slice(ch.length)); },
    /** 以字碼開頭的字（給「打到一半」提示用），依常用度排序 */
    prefix(code, limit = 20) {
      const out = [];
      for (const ch of freq) { const c = primary.get(ch); if (c && c.startsWith(code)) { out.push(ch); if (out.length >= limit) break; } }
      return out;
    },
    nChars: primary.size,
    isHan(ch) { return /\p{Script=Han}/u.test(ch); },
  };

  /** 標點符號：中文模式下按鍵直接變全形標點（不用切換輸入法）。
   *  [ ] 依序輸出「」、『』成對；也可以用倉頡的「重」碼（zxab＝，）。 */
  CJ.PUNCT = {
    ',': '，', '.': '。', ';': '；', ':': '：', '?': '？', '!': '！', '\\': '、', '/': '／',
    '(': '（', ')': '）', '<': '《', '>': '》', '~': '～', '-': '－', '_': '——', '"': '“”', "'": '‘’',
    '[': '「', ']': '」', '{': '『', '}': '』', '@': '＠', '#': '＃', '$': '＄', '%': '％', '^': '……',
    '&': '＆', '*': '＊', '+': '＋', '=': '＝', '|': '｜', '`': '・',
  };
  /** 全形 ↔ 半形（標點練習可以選「半形也算對」） */
  CJ.HALF = { '，': ',', '。': '.', '；': ';', '：': ':', '？': '?', '！': '!', '、': ',', '（': '(', '）': ')',
    '「': '"', '」': '"', '『': "'", '』': "'", '《': '<', '》': '>', '～': '~', '－': '-', '／': '/', '…': '...' };
  CJ.isPunct = (ch) => /[\p{P}\p{S}]/u.test(ch);
  /** 標點符號的按鍵說明（教學與練習用） */
  CJ.punctKey = function (ch) {
    for (const [k, v] of Object.entries(CJ.PUNCT)) {
      if (v === ch || v[0] === ch) return { key: k, how: '直接按 ' + keyLabel(k) };
      if (v.length === 2 && v[1] === ch) return { key: k, how: '再按一次 ' + keyLabel(k) + '（成對的第二個）' };
    }
    const z = CJ.codes(ch).find((c) => c[0] === 'z');
    if (z) return { key: z[0], how: '打「' + CJ.names(z) + '」（' + z.toUpperCase() + '）' };
    return null;
  };
  function keyLabel(k) {
    const shift = '~!@#$%^&*()_+{}|:"<>?';
    return shift.includes(k) ? 'Shift ＋ ' + ({ '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/' }[k] || k) : k;
  }
  CJ.keyLabel = keyLabel;

  global.CJ = CJ;
})(typeof window !== 'undefined' ? window : globalThis);
