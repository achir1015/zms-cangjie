# 倉頡輸入法 — 網頁／Three.js 遊戲版

由「資料助秘倉頡輸入與教學」提供。純 JavaScript，不需要安裝系統輸入法，可以放進任何網頁或 Three.js、Babylon.js、PlayCanvas 等 3D 網頁遊戲。

## 檔案
- `cjdata.js`：倉頡五代碼表（約 2 萬 1 千字）
- `cj.js`：查碼、查字、字根名稱
- `ime.js`：輸入法（CangjieIME）
- `keyboard.js`＋`keyboard.css`：3D 倉頡鍵盤（有按下動畫，手機、眼動鼠可用）
- `example.html`：範例（輸入框＋沒有輸入框的遊戲用法）

## 最簡單的用法
```html
<script src="cjdata.js"></script><script src="cj.js"></script><script src="ime.js"></script>
<script>
  const ime = new CangjieIME({ onChange: (s) => showCandidates(s) });
  ime.attach(document.querySelector('#chat'));           // 接到輸入框
</script>
```
3D 遊戲沒有輸入框時：
```js
const ime = new CangjieIME({ onCommit: (t) => sign.text += t, onChange: (s) => drawCandidates(s.names, s.cands) });
canvas.addEventListener('keydown', (e) => { if (ime.key(e)) e.preventDefault(); });
canvas.addEventListener('keyup', (e) => { if (ime.key(e)) e.preventDefault(); });
```
`s.code` 目前字碼、`s.names` 字根名稱、`s.cands` 這一頁的候選字、`ime.pick(i)` 選字、`ime.press('a')` 虛擬鍵盤送鍵。

## 授權
程式 GPL-3.0；碼表取自 rime/rime-cangjie（LGPL-3.0），倉頡輸入法由朱邦復先生發明。
