"""產生倉頡字碼資料 assets/data/cjdata.js（電腦版、線上版、手機版、遊戲輸入工具包共用同一份）。

來源（都是 LGPL，見 LICENSES/）：
* rime/rime-cangjie  cangjie5.base.dict.yaml —— 倉頡五代單字碼表（朱邦復先生發明，碼表源自《五倉世紀》）
  碼表的排列順序就是重碼字的候選順序（例如 廿田 先「苗」後「曲」，難廿田 直接是「曲」）
* rime/rime-essay    essay.txt —— 詞頻（用來排出常用字順序與「聯想詞」）

臺灣用字：用 OpenCC t2tw 把常用字、聯想詞轉成臺灣標準字形（爲→為、衆→眾、啓→啟…）。

用法（需要網路，第一次會下載兩個碼表到 tools/src/，之後離線也能跑）：
  python tools/make_dict.py
"""
import collections
import json
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(HERE, "tools", "src")
OUT = os.path.join(HERE, "assets", "data", "cjdata.js")
URLS = {
    "cangjie5.base.dict.yaml": "https://raw.githubusercontent.com/rime/rime-cangjie/master/cangjie5.base.dict.yaml",
    "essay.txt": "https://raw.githubusercontent.com/rime/rime-essay/master/essay.txt",
}
N_FREQ = 6000          # 常用字（依詞頻排序）
N_WORDS = 16000        # 聯想詞


def fetch(name):
    os.makedirs(SRC, exist_ok=True)
    p = os.path.join(SRC, name)
    if not os.path.isfile(p):
        print("下載", URLS[name])
        req = urllib.request.Request(URLS[name], headers={"User-Agent": "zms-cangjie-dict-builder"})
        with urllib.request.urlopen(req, timeout=120) as r, open(p, "wb") as f:
            f.write(r.read())
    return p


def is_han(ch):
    o = ord(ch)
    return 0x4E00 <= o <= 0x9FFF or 0x3400 <= o <= 0x4DBF or 0x20000 <= o <= 0x2FFFF or 0xF900 <= o <= 0xFAFF


def main():
    import opencc
    t2tw = opencc.OpenCC("t2tw")

    # ---------------------------------------------------------------- 單字碼表
    by_code = collections.OrderedDict()       # code -> [字…]（保持碼表順序＝候選順序）
    primary = {}                              # 字 -> 主要字碼（第一個不是 x／z 開頭的碼）
    body = False
    for line in open(fetch("cangjie5.base.dict.yaml"), encoding="utf-8"):
        line = line.rstrip("\n")
        if line == "...":
            body = True
            continue
        if not body or not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 2:
            continue
        ch, code = parts[0], parts[1].strip()
        if not re.fullmatch(r"[a-z]{1,6}", code):
            continue
        if code in ("x", "z"):               # 舊版快捷碼（難＝的、重＝我），不收
            continue
        lst = by_code.setdefault(code, [])
        if ch not in lst:
            lst.append(ch)
        if code[0] not in "xz" and ch not in primary:
            primary[ch] = code

    # ---------------------------------------------------------------- 詞頻 → 常用字、聯想詞
    cf = collections.Counter()
    words = []
    for line in open(fetch("essay.txt"), encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 2:
            continue
        w, n = p[0], int(p[1])
        for ch in w:
            cf[ch] += n
        if 2 <= len(w) <= 4:
            words.append((n, w))
    tw_cf = collections.Counter()
    for ch, n in cf.items():
        t = t2tw.convert(ch)
        if len(t) == 1 and is_han(t) and t in primary:
            tw_cf[t] += n
    freq = [ch for ch, _ in tw_cf.most_common(N_FREQ)]

    words.sort(reverse=True)
    seen, wl = set(), []
    for n, w in words:
        t = t2tw.convert(w)
        if t in seen or not all(c in primary for c in t):
            continue
        seen.add(t)
        wl.append(t)
        if len(wl) >= N_WORDS:
            break

    # ---------------------------------------------------------------- 符號（重 z 開頭的碼：標點、括號、數學符號…）
    sym = collections.OrderedDict((c, chs) for c, chs in by_code.items() if c.startswith("z"))
    codes = "\n".join("%s\t%s" % (c, "".join(chs)) for c, chs in by_code.items())

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("/* 倉頡五代字碼資料（由 tools/make_dict.py 產生，請勿手動修改）\n"
                " * 單字碼表：rime/rime-cangjie cangjie5.base.dict.yaml（LGPL-3.0；倉頡輸入法由朱邦復先生發明）\n"
                " * 詞頻：rime/rime-essay essay.txt（LGPL-3.0），已用 OpenCC t2tw 轉為臺灣用字 */\n")
        f.write("window.CJ_DATA = ")
        json.dump({"codes": codes, "freq": "".join(freq), "words": " ".join(wl), "nchars": len(primary),
                   "nsym": sum(len(v) for v in sym.values())}, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print("字碼 %d 組、%d 字、常用字 %d、聯想詞 %d、符號 %d → %s（%.0f KB）" % (
        len(by_code), len(primary), len(freq), len(wl), sum(len(v) for v in sym.values()), OUT,
        os.path.getsize(OUT) / 1024))


if __name__ == "__main__":
    main()
