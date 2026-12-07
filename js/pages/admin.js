/* 系統：關於與更新、虛擬範例、自訂文章與試卷、檢定規則、使用者與權限、單位設定、備份還原、操作紀錄。 */
(function (global) {
  'use strict';
  const { h } = global.UI;
  const P = global.Platform;
  const S = global.Store;

  const Page = {
    async render(main, arg) {
      this.main = main;
      const tabs = [['about', '關於與更新']];
      if (!P.desktop || P.can('SYS', 2)) tabs.push(['demo', '虛擬範例']);
      if (!P.desktop || P.can('ART', 2)) tabs.push(['articles', '自訂文章與試卷']);
      if (!P.desktop || P.can('EXAM', 2)) tabs.push(['exam', '檢定規則']);
      if (P.desktop && P.can('SYS', 1)) tabs.push(['users', '使用者與權限'], ['company', '單位與備份'], ['audit', '操作紀錄']);
      if (!P.desktop) tabs.push(['data', '資料備份']);
      this.bar = h('div', { class: 'subtabs' }, tabs.map(([k, t]) => h('button', { 'data-s': k, onclick: () => this.show(k) }, t)));
      this.body = h('div');
      main.append(this.bar, this.body);
      this.show(tabs.some((t) => t[0] === arg) ? arg : 'about');
    },
    show(k) {
      global.UI.$$('button', this.bar).forEach((b) => b.classList.toggle('on', b.dataset.s === k));
      this.body.innerHTML = '';
      this[k]();
    },
    card(title, ...kids) { const c = h('div', { class: 'card' }, h('h2', {}, title), ...kids); this.body.append(c); return c; },

    about() {
      const ver = global.CJ_VERSION;
      this.card('資料助秘倉頡輸入與教學',
        h('div', { class: 'about' }, h('img', { src: 'icons/icon-192.png', alt: '' }), h('div', {},
          h('p', {}, '版本 ', h('b', {}, ver), '　', P.desktop ? '電腦版（內建 MariaDB 資料庫）' : P.mobileApp ? '手機版' : '線上版（資料存在這台裝置）'),
          h('p', {}, '開發：吳玉柱 先生 與 Claude AI Opus 5.5'),
          h('p', { class: 'muted small' }, '倉頡輸入法由朱邦復先生發明。碼表取自 rime/rime-cangjie（LGPL-3.0），詞頻取自 rime/rime-essay（LGPL-3.0）；3D 畫面使用 Three.js（MIT）。教學語音以 IndexTTS 依真人聲音樣本產生。'))),
        h('div', { class: 'acts' },
          h('button', { class: 'primary', onclick: () => global.App.checkUpdate(true) }, '🔄 檢查更新'),
          P.desktop ? h('button', { onclick: async () => { try { await P.api('shortcut'); global.UI.toast('已在桌面建立捷徑', 'ok'); } catch (e) { global.UI.toast(e.message, 'err'); } } }, '🖥 建立桌面捷徑') : null,
          !P.desktop && !P.mobileApp ? h('button', { onclick: () => this.installHint() }, '📲 建立捷徑／安裝到主畫面') : null,
          h('button', { onclick: () => { Object.keys(localStorage).filter((k) => k.startsWith('cj.guideSeen')).forEach((k) => localStorage.removeItem(k)); global.UI.toast('下次開啟會再自動播放語音教學', 'ok'); } }, '🔊 重新顯示新手教學'),
          !P.desktop ? h('button', { onclick: () => P.openUrl('https://github.com/achir1015/zms-cangjie/releases/latest') }, '⬇ 下載電腦版／手機版') : null));
    },
    installHint() {
      const ios = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
      global.UI.alert(ios ? 'iPhone／iPad：按 Safari 下方的「分享」→「加入主畫面」，就會出現資料助秘倉頡的小圖示。也可以到「下載」頁用線上安裝裝 App 版。'
        : '電腦的 Chrome／Edge：按網址列右邊的「安裝」圖示（或選單 →「應用程式」→「安裝此網站」），桌面與開始功能表就會有資料助秘倉頡的捷徑小圖示。Android：Chrome 選單 →「加到主畫面」。', '建立捷徑');
    },

    demo() {
      if (!P.desktop) {
        const on = S.hasLocalDemo();
        this.card('虛擬範例（學習與測試用）', h('p', {}, '載入 30 天逐漸進步的範例成績，讓您先看看「成績」頁的進步曲線與紀錄長什麼樣子。範例資料都標記為「範例」，可以隨時清除，不會影響您自己的成績。'),
          h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => { S.localDemo(true); global.UI.toast('已載入範例成績', 'ok'); global.App.go('report'); } }, on ? '重新載入範例成績' : '載入範例成績'),
            on ? h('button', { onclick: () => { S.localDemo(false); global.UI.toast('已清除範例成績', 'ok'); this.show('demo'); } }, '清除範例成績') : null),
          h('p', { class: 'hint' }, '另外，內建的 3 份檢定試卷、8 篇文章都是虛擬範例內容，可以直接拿來練習與模擬測驗。'));
        return;
      }
      const out = h('div');
      this.card('虛擬範例（學習與測試用）',
        h('p', {}, '一鍵建立範例帳號與資料：林老師（demo_t）與五位學生（demo_s1～demo_s5，分在「示範班」「夜間班」），密碼都是 ', h('code', {}, 'demo123'), '；還有兩篇老師自訂的文章／試卷，以及 30 天的練習、遊戲、每週檢定成績（逐漸進步）。'),
        h('p', {}, '適合：老師先看看成績報表、班級排行；學生登入範例帳號試用；測試權限設定。所有範例資料都有標記，可以一鍵清除，不會動到真正的使用者。'),
        h('div', { class: 'acts' },
          h('button', { class: 'primary', onclick: async () => { try { const r = await P.api('demo_make'); out.textContent = '已建立 ' + r.users + ' 個範例帳號、' + r.records + ' 筆範例成績。可以登出後用 demo_s1／demo123 登入試用，或到「成績」看全部學員與排行。'; } catch (e) { global.UI.toast(e.message, 'err'); } } }, '建立／重建虛擬範例'),
          h('button', { onclick: async () => { if (!(await global.UI.confirm('清除全部虛擬範例帳號與範例成績？（真正的使用者資料不會被刪）', '清除'))) return; try { const r = await P.api('demo_clear'); out.textContent = '已清除 ' + r.users + ' 個範例帳號與相關資料。'; } catch (e) { global.UI.toast(e.message, 'err'); } } }, '清除虛擬範例')),
        out);
    },

    async articles() {
      const list = h('div');
      const c = this.card('自訂文章與檢定試卷', h('p', { class: 'hint' }, P.desktop ? '老師新增的文章會出現在「練習 → 文章」，試卷會出現在「輸入檢定」，所有使用者都看得到（取消「共用」則只有自己看得到）。' : '線上版的自訂文章存在這台裝置的瀏覽器裡。'),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => this.editArticle({ kind: 'article', title: '', body: '', level: '初級', shared: true }) }, '＋ 新增文章'),
          h('button', { onclick: () => this.editArticle({ kind: 'exam', title: '', body: '', level: '中級', shared: true }) }, '＋ 新增檢定試卷'),
          h('button', { onclick: () => this.importTxt() }, '📄 從文字檔匯入')), list);
      const rows = (await S.articles('article')).concat(await S.articles('exam')).filter((a) => a.custom);
      if (!rows.length) { list.append(h('p', { class: 'muted' }, '還沒有自訂的文章或試卷。')); return c; }
      list.append(h('table', { class: 'grid' }, h('tr', {}, ['種類', '標題', '難度', '字數', '建立人', ''].map((t) => h('th', {}, t))),
        rows.map((a) => h('tr', {}, h('td', {}, a.kind === 'exam' ? '檢定試卷' : '文章'), h('td', {}, a.title), h('td', {}, a.level || ''), h('td', { class: 'num' }, a.chars), h('td', {}, a.owner_name || '我'),
          h('td', {}, h('button', { class: 'small', onclick: async () => this.editArticle(await S.article(a)) }, '修改'), ' ',
            h('button', { class: 'small', onclick: async () => { if (await global.UI.confirm('刪除「' + a.title + '」？', '刪除')) { await S.deleteArticle(a.id); this.show('articles'); } } }, '刪除'))))));
      return c;
    },
    editArticle(a) {
      const kind = h('select', {}, h('option', { value: 'article', selected: a.kind !== 'exam' }, '文章練習'), h('option', { value: 'exam', selected: a.kind === 'exam' }, '檢定試卷'));
      const title = h('input', { value: a.title || '', placeholder: '標題' });
      const level = h('select', {}, ['入門', '初級', '中級', '高級'].map((l) => h('option', { selected: a.level === l }, l)));
      const body = h('textarea', { rows: 12, placeholder: '貼上文章內容（換行會自動接起來）' });
      body.value = a.body || '';
      const shared = h('input', { type: 'checkbox', checked: a.shared !== false });
      const cnt = h('small', { class: 'muted' });
      const upd = () => (cnt.textContent = Array.from(body.value.replace(/\s/g, '')).length + ' 字');
      body.addEventListener('input', upd); upd();
      global.UI.dialog({ title: a.id ? '修改文章' : '新增文章', width: '720px', body: h('div', { class: 'form' }, h('div', { class: 'row-flex' }, kind, level, P.desktop ? h('label', { class: 'chk' }, shared, '共用給所有人') : null), title, body, cnt),
        buttons: [{ text: '取消' }, { text: '儲存', cls: 'primary', onclick: async () => {
          try { await S.saveArticle({ id: a.id, kind: kind.value, title: title.value.trim(), level: level.value, body: body.value.trim(), shared: shared.checked }); global.UI.toast('已儲存', 'ok'); this.show('articles'); }
          catch (e) { global.UI.toast(e.message, 'err'); return false; }
        } }] });
    },
    async importTxt() {
      let files = await P.pickTextFiles('text');
      if (!files) {
        files = await new Promise((res) => { const i = h('input', { type: 'file', accept: '.txt,text/plain' }); i.onchange = async () => { const f = i.files[0]; res(f ? [{ name: f.name, text: await f.text() }] : []); }; i.click(); });
      }
      if (files && files[0]) this.editArticle({ kind: 'article', title: files[0].name.replace(/\.txt$/i, ''), body: files[0].text, level: '初級', shared: true });
    },

    async exam() {
      const r = JSON.parse(JSON.stringify(await S.examRule()));
      const minutes = h('input', { type: 'number', min: 1, max: 60, value: r.minutes });
      const penalty = h('input', { type: 'number', min: 0, max: 5, step: 0.5, value: r.penalty });
      const rows = h('div', { class: 'levels' });
      const pass = h('select');
      const draw = () => {
        rows.innerHTML = ''; pass.innerHTML = '';
        r.levels.forEach((l, i) => {
          rows.append(h('div', { class: 'row-flex' }, h('input', { value: l.name, oninput: (e) => { l.name = e.target.value; } }), h('span', {}, '每分鐘淨字數 ≥'),
            h('input', { type: 'number', min: 0, value: l.cpm, oninput: (e) => { l.cpm = Number(e.target.value); } }),
            h('button', { class: 'small', onclick: () => { r.levels.splice(i, 1); draw(); } }, '刪除')));
          pass.append(h('option', { selected: l.name === r.pass }, l.name));
        });
      };
      draw();
      this.card('檢定規則',
        h('div', { class: 'form' }, h('label', {}, '測驗時間（分鐘） ', minutes), h('label', {}, '錯一字扣幾字 ', penalty), h('h3', {}, '等級門檻'), rows,
          h('button', { class: 'small', onclick: () => { r.levels.push({ name: '新等級', cpm: 0 }); draw(); } }, '＋ 等級'), h('label', {}, '及格等級 ', pass)),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: async () => {
          try { await S.saveExamRule({ minutes: Number(minutes.value), penalty: Number(penalty.value), levels: r.levels, pass: pass.value }); global.UI.toast('檢定規則已儲存', 'ok'); }
          catch (e) { global.UI.toast(e.message, 'err'); }
        } }, '儲存'), h('button', { onclick: () => { Object.assign(r, JSON.parse(JSON.stringify(S.defaultRule))); minutes.value = r.minutes; penalty.value = r.penalty; draw(); } }, '恢復預設')),
        h('p', { class: 'hint' }, '常見做法：10 分鐘、錯一字扣一字。等級門檻可依班級程度調整。'));
    },

    async users() {
      const st = P.state || {};
      const list = h('div');
      this.card('使用者與權限', h('div', { class: 'acts' }, P.can('SYS', 2) ? h('button', { class: 'primary', onclick: () => this.editUser({ is_new: true, role: '學生', perms: st.roles['學生'], active: 1 }) }, '＋ 新增使用者') : null), list);
      const rows = await P.get('users');
      list.append(h('table', { class: 'grid' }, h('tr', {}, ['帳號', '姓名', '角色', '班級', '狀態', '最近登入', ''].map((t) => h('th', {}, t))),
        rows.map((u) => h('tr', { class: u.demo ? 'demo' : '' }, h('td', {}, u.uid), h('td', {}, u.name + (u.demo ? '（範例）' : '')), h('td', {}, u.is_admin ? '系統管理員' : u.role), h('td', {}, u.dept),
          h('td', {}, u.active ? '啟用' : '停用'), h('td', {}, u.last_login), h('td', {}, P.can('SYS', 2) ? h('button', { class: 'small', onclick: () => this.editUser(u) }, '修改') : null)))));
    },
    editUser(u) {
      const st = P.state;
      const uid = h('input', { value: u.uid || '', placeholder: '帳號', disabled: !u.is_new });
      const name = h('input', { value: u.name || '', placeholder: '姓名' });
      const dept = h('input', { value: u.dept || '', placeholder: '班級／部門（排行榜用）' });
      const pw = h('input', { type: 'password', placeholder: u.is_new ? '密碼（至少 6 個字）' : '新密碼（不改請留白）' });
      const role = h('select', {}, Object.keys(st.roles).map((r) => h('option', { selected: r === (u.is_admin ? '系統管理員' : u.role) }, r)));
      const active = h('input', { type: 'checkbox', checked: u.active !== 0 });
      const perms = Object.assign({}, u.perms || st.roles[role.value]);
      const grid = h('table', { class: 'grid small' });
      const drawPerms = () => {
        grid.innerHTML = '';
        grid.append(h('tr', {}, h('th', {}, '功能'), ['無', '使用', '維護'].map((t) => h('th', {}, t))), st.funcs.map((f) => h('tr', { title: f.desc }, h('td', {}, f.name),
          [0, 1, 2].map((l) => h('td', {}, h('input', { type: 'radio', name: 'p_' + f.id, checked: Number(perms[f.id] || 0) === l, onchange: () => { perms[f.id] = l; } }))))));
      };
      role.onchange = () => { Object.assign(perms, st.roles[role.value]); drawPerms(); };
      drawPerms();
      global.UI.dialog({ title: u.is_new ? '新增使用者' : '修改使用者', width: '600px', body: h('div', { class: 'form' }, uid, name, dept, pw, h('label', {}, '角色範本 ', role), h('label', { class: 'chk' }, active, '啟用'), grid),
        buttons: [!u.is_new ? { text: '刪除', onclick: async () => { if (!(await global.UI.confirm('刪除帳號 ' + u.uid + '？', '刪除'))) return false; try { await P.api('user_delete', { uid: u.uid }); this.show('users'); } catch (e) { global.UI.toast(e.message, 'err'); return false; } } } : null,
          { text: '取消' }, { text: '儲存', cls: 'primary', onclick: async () => {
            try { await P.api('user_save', { uid: uid.value, name: name.value, dept: dept.value, pw: pw.value, role: role.value, is_admin: role.value === '系統管理員', active: active.checked ? 1 : 0, perms, is_new: !!u.is_new }); global.UI.toast('已儲存', 'ok'); this.show('users'); }
            catch (e) { global.UI.toast(e.message, 'err'); return false; }
          } }].filter(Boolean) });
    },

    async company() {
      const c = await P.get('company');
      const name = h('input', { value: c.name, placeholder: '單位名稱（印在檢定成績單上）' });
      const out = h('input', { value: c.out_dir, placeholder: c.default_out });
      this.card('單位設定', h('div', { class: 'form' }, h('label', {}, '單位名稱 ', name), h('label', {}, '匯出檔案資料夾 ', out)),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: async () => { try { await P.api('company', { name: name.value, out_dir: out.value }); P.state.company = { name: name.value }; global.UI.toast('已儲存', 'ok'); } catch (e) { global.UI.toast(e.message, 'err'); } } }, '儲存'),
          h('button', { onclick: async () => { const d = await P.api('native', { what: 'pick_folder', start: out.value || c.default_out }); if (d) out.value = d; } }, '選資料夾…')));
      this.card('備份與還原', h('p', {}, '備份會把帳號、成績、自訂文章存成一個 .sql.gz 檔。建議每週備份一次，放到隨身碟或雲端硬碟。'),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: async () => { try { const r = await P.api('backup'); global.UI.toast('已備份：' + r.paths[0], 'ok'); } catch (e) { global.UI.toast(e.message, 'err'); } } }, '💾 立即備份'),
          h('button', { onclick: async () => {
            const paths = await P.api('native', { what: 'pick_file', kind: 'backup' });
            if (!paths || !paths[0]) return;
            if (!(await global.UI.confirm('還原會用備份檔的內容取代目前的資料，確定嗎？', '還原'))) return;
            try { await P.api('restore', { path: paths[0] }); global.UI.toast('還原完成，請重新登入', 'ok'); setTimeout(() => location.reload(), 1500); } catch (e) { global.UI.toast(e.message, 'err'); }
          } }, '♻ 從備份還原')));
    },

    async audit() {
      const rows = await P.get('audit');
      this.card('操作紀錄（最近 300 筆）', h('div', { class: 'table-wrap' }, h('table', { class: 'grid' }, h('tr', {}, ['時間', '帳號', '動作', '對象', '內容'].map((t) => h('th', {}, t))),
        rows.map((r) => h('tr', {}, h('td', {}, r.at), h('td', {}, r.uid), h('td', {}, r.action), h('td', {}, r.target), h('td', { class: 'small' }, (r.detail || '').slice(0, 120)))))));
    },

    data() {
      this.card('資料備份（線上版）', h('p', {}, '線上版的成績、自訂文章、設定都存在這台裝置的瀏覽器裡。換電腦或清除瀏覽器資料前，請先匯出備份。'),
        h('div', { class: 'acts' }, h('button', { class: 'primary', onclick: () => P.saveBlob(new Blob([S.exportLocal()], { type: 'application/json' }), '倉頡練習備份.json') }, '⬇ 匯出備份'),
          h('button', { onclick: () => { const i = h('input', { type: 'file', accept: '.json' }); i.onchange = async () => { try { S.importLocal(await i.files[0].text()); global.UI.toast('已匯入', 'ok'); } catch (e) { global.UI.toast(e.message, 'err'); } }; i.click(); } }, '⬆ 匯入備份')));
    },
  };
  global.App.register('admin', Page);
})(window);
