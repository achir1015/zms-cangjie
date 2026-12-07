"""資料表定義（唯一來源）：建表 SQL 與欄位中文說明。

資料庫 zms_cangjie：使用者、權限、操作紀錄、自訂文章與檢定試卷、練習／遊戲／檢定成績、每個字的熟練度。
內建文章、內建試卷、倉頡字碼都在網頁的 data/*.js（線上版、手機版共用），資料庫只放使用者自己加的與成績。
"""

# (表名, 中文名稱, [(欄位, SQL 型別與屬性, 中文說明)], 其他限制)
TABLES = [
    ("sys_meta", "系統參數", [
        ("k", "VARCHAR(40) NOT NULL PRIMARY KEY", "參數代號"),
        ("v", "TEXT", "參數值")], []),
    ("sys_company", "單位設定（單一公司／學校）", [
        ("id", "INT NOT NULL PRIMARY KEY", "固定 1"),
        ("name", "VARCHAR(120) NOT NULL DEFAULT ''", "單位名稱（印在檢定成績單上）"),
        ("out_dir", "VARCHAR(400) NOT NULL DEFAULT ''", "匯出檔案存放資料夾（空白＝文件\\資料助秘倉頡）"),
        ("exam_rule", "TEXT", "檢定規則（JSON：時間、錯字扣分、等級門檻）")], []),
    ("sys_user", "使用者", [
        ("uid", "VARCHAR(30) NOT NULL PRIMARY KEY", "帳號"),
        ("name", "VARCHAR(60) NOT NULL", "姓名"),
        ("pw_hash", "VARCHAR(200) NOT NULL", "密碼雜湊（PBKDF2）"),
        ("role", "VARCHAR(30) NOT NULL DEFAULT ''", "角色範本"),
        ("dept", "VARCHAR(30) NOT NULL DEFAULT ''", "班級／部門"),
        ("is_admin", "TINYINT NOT NULL DEFAULT 0", "系統管理員"),
        ("active", "TINYINT NOT NULL DEFAULT 1", "啟用"),
        ("demo", "TINYINT NOT NULL DEFAULT 0", "虛擬範例帳號（可一鍵清除）"),
        ("last_login", "DATETIME NULL", "最近登入"),
        ("created_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "建立時間")], []),
    ("sys_user_perm", "使用者權限", [
        ("uid", "VARCHAR(30) NOT NULL", "帳號"),
        ("func", "VARCHAR(10) NOT NULL", "功能代號"),
        ("lvl", "TINYINT NOT NULL DEFAULT 0", "等級 0 無、1 使用、2 維護")], ["PRIMARY KEY (uid, func)"]),
    ("sys_audit_log", "操作紀錄", [
        ("id", "BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY", "流水號"),
        ("at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "時間"),
        ("uid", "VARCHAR(30) NOT NULL DEFAULT ''", "使用者"),
        ("action", "VARCHAR(30) NOT NULL", "動作"),
        ("target", "VARCHAR(80) NOT NULL DEFAULT ''", "對象"),
        ("detail", "TEXT", "內容")], ["KEY ix_at (at)"]),
    ("cj_article", "自訂文章與檢定試卷", [
        ("id", "INT NOT NULL AUTO_INCREMENT PRIMARY KEY", "流水號"),
        ("kind", "VARCHAR(10) NOT NULL DEFAULT 'article'", "article 文章練習、exam 檢定試卷、word 詞語練習"),
        ("title", "VARCHAR(120) NOT NULL", "標題"),
        ("level", "VARCHAR(20) NOT NULL DEFAULT ''", "難度（入門／初級／中級／高級）"),
        ("body", "MEDIUMTEXT", "內文"),
        ("owner", "VARCHAR(30) NOT NULL DEFAULT ''", "建立人"),
        ("shared", "TINYINT NOT NULL DEFAULT 1", "全部使用者都看得到"),
        ("demo", "TINYINT NOT NULL DEFAULT 0", "虛擬範例資料"),
        ("created_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "建立時間"),
        ("updated_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP", "最後修改")],
     ["KEY ix_kind (kind)"]),
    ("cj_record", "練習、遊戲、檢定成績", [
        ("id", "BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY", "流水號"),
        ("uid", "VARCHAR(30) NOT NULL", "帳號"),
        ("kind", "VARCHAR(12) NOT NULL", "key 字根鍵位、char 單字、word 詞語、punct 標點、article 文章、game 遊戲、exam 檢定"),
        ("item", "VARCHAR(60) NOT NULL DEFAULT ''", "課程／文章／遊戲代號"),
        ("title", "VARCHAR(120) NOT NULL DEFAULT ''", "名稱"),
        ("total", "INT NOT NULL DEFAULT 0", "題目字數"),
        ("correct", "INT NOT NULL DEFAULT 0", "正確字數"),
        ("wrong", "INT NOT NULL DEFAULT 0", "錯誤字數"),
        ("seconds", "INT NOT NULL DEFAULT 0", "花費秒數"),
        ("cpm", "DECIMAL(7,1) NOT NULL DEFAULT 0", "每分鐘正確字數"),
        ("accuracy", "DECIMAL(5,1) NOT NULL DEFAULT 0", "正確率（%）"),
        ("score", "INT NOT NULL DEFAULT 0", "分數（遊戲得分／檢定淨字數）"),
        ("grade", "VARCHAR(20) NOT NULL DEFAULT ''", "檢定等級"),
        ("passed", "TINYINT NOT NULL DEFAULT 0", "檢定是否通過"),
        ("detail", "TEXT", "細節（JSON：打錯的字等）"),
        ("demo", "TINYINT NOT NULL DEFAULT 0", "虛擬範例資料"),
        ("at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP", "時間")],
     ["KEY ix_uid (uid, at)", "KEY ix_kind (kind, at)"]),
    ("cj_charstat", "每個字的熟練度（弱字複習用）", [
        ("uid", "VARCHAR(30) NOT NULL", "帳號"),
        ("ch", "VARCHAR(4) NOT NULL", "字"),
        ("hits", "INT NOT NULL DEFAULT 0", "打對次數"),
        ("misses", "INT NOT NULL DEFAULT 0", "打錯次數"),
        ("last_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP", "最近練習")],
     ["PRIMARY KEY (uid, ch)"]),
    ("cj_pref", "個人偏好（教學是否看過、輸入法設定等）", [
        ("uid", "VARCHAR(30) NOT NULL PRIMARY KEY", "帳號"),
        ("data", "TEXT", "設定（JSON）")], []),
]


def ddl():
    out = []
    for name, title, cols, extra in TABLES:
        body = ["  `%s` %s COMMENT '%s'" % (c, t, d.replace("'", "''")) for c, t, d in cols]
        body += ["  " + x for x in extra]
        out.append("CREATE TABLE IF NOT EXISTS `%s` (\n%s\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 "
                   "COLLATE=utf8mb4_bin COMMENT='%s'" % (name, ",\n".join(body), title.replace("'", "''")))
    return out
