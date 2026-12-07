"""權限功能、角色範本、檢定規則預設值、虛擬範例資料（學習與測試用）。"""
import datetime
import json
import random

# 權限功能：(代號, 名稱, 說明)；等級 0 無、1 使用、2 維護
FUNCS = [
    ("LEARN", "學習與練習", "等級 1 以上可以看倉頡教學、做字根／單字／詞語／標點／文章練習、使用輸入板"),
    ("GAME", "倉頡遊戲", "等級 1 以上可以玩 3D 字雨太空戰、字根打地鼠等遊戲"),
    ("EXAM", "中文輸入檢定", "等級 1 可以應考；等級 2 可以修改檢定規則（時間、錯字扣分、等級門檻）"),
    ("ART", "文章與試卷", "等級 1 可以用共用文章與試卷；等級 2 可以新增、修改、刪除文章與檢定試卷"),
    ("RPT", "成績報表", "等級 1 只看自己的成績；等級 2 可以看全部學員成績、班級排行、匯出 CSV"),
    ("SYS", "系統管理", "使用者與權限、單位設定、虛擬範例、備份還原、版本更新、操作紀錄"),
]
FUNC_NAMES = {f[0]: f[1] for f in FUNCS}
LEVEL_NAMES = {0: "無", 1: "使用", 2: "維護"}


def _r(**kw):
    return {f[0]: kw.get(f[0], 0) for f in FUNCS}


ROLES = {
    "系統管理員": {f[0]: 2 for f in FUNCS},
    "老師": _r(LEARN=2, GAME=2, EXAM=2, ART=2, RPT=2),
    "學生": _r(LEARN=1, GAME=1, EXAM=1, ART=1, RPT=1),
    "訪客": _r(LEARN=1, GAME=1),
}

# 檢定規則（可在「系統 → 檢定規則」修改）。等級門檻＝每分鐘淨字數（正確字數 − 錯字 × 扣分倍數）÷ 分鐘
DEFAULT_EXAM_RULE = {
    "minutes": 10,
    "penalty": 1,
    "levels": [
        {"name": "入門", "cpm": 10},
        {"name": "初級", "cpm": 20},
        {"name": "中級", "cpm": 35},
        {"name": "高級", "cpm": 50},
        {"name": "專業", "cpm": 70},
    ],
    "pass": "初級",
}


def seed_all(db, first=False):
    """每次開啟都會補上缺的參考資料（INSERT IGNORE，不覆蓋使用者修改過的內容）。"""
    db.exec("INSERT IGNORE INTO sys_company (id, name, exam_rule) VALUES (1, '', %s)",
            (json.dumps(DEFAULT_EXAM_RULE, ensure_ascii=False),))


# ================================================================ 虛擬範例（學習與測試用）
DEMO_PW = "demo123"
DEMO_USERS = [
    ("demo_t", "林老師（範例）", "老師", "示範班"),
    ("demo_s1", "王小明（範例）", "學生", "示範班"),
    ("demo_s2", "陳美玲（範例）", "學生", "示範班"),
    ("demo_s3", "張志豪（範例）", "學生", "示範班"),
    ("demo_s4", "李佳穎（範例）", "學生", "夜間班"),
    ("demo_s5", "吳建宏（範例）", "學生", "夜間班"),
]
DEMO_ARTICLES = [
    ("article", "範例：公司公告", "初級",
     "各位同仁好：本公司將於下週三舉辦年度健康檢查，請大家於上午九點前到三樓會議室報到。"
     "檢查前一天晚上十點以後請勿進食，當天請攜帶健保卡。如有任何問題，請洽人事室分機一二三。"),
    ("exam", "範例：中文輸入檢定試卷（老師自訂）", "中級",
     "數位時代裡，打字是每個人都需要的基本能力。倉頡輸入法依照字形拆碼，不受發音影響，"
     "只要熟悉二十四個字根與取碼規則，就能又快又準地輸入中文。持續練習，速度自然會越來越快。"),
]


def make_demo(db, now=None):
    """建立虛擬範例：一位老師、五位學生（密碼 demo123）、兩篇自訂文章、30 天的練習與檢定成績（逐漸進步）。
    已存在就先清掉重建；全部標記 demo=1，可以一鍵清除，不會動到真正的使用者資料。"""
    from . import passwords
    clear_demo(db)
    now = now or datetime.datetime.now()
    rnd = random.Random(20261207)
    pw = passwords.make(DEMO_PW)
    for uid, name, role, dept in DEMO_USERS:
        db.exec("INSERT INTO sys_user (uid, name, pw_hash, role, dept, demo) VALUES (%s,%s,%s,%s,%s,1)",
                (uid, name, pw, role, dept))
        db.exec_many("INSERT INTO sys_user_perm (uid, func, lvl) VALUES (%s,%s,%s)",
                     [(uid, f, lvl) for f, lvl in ROLES[role].items()])
    for kind, title, level, body in DEMO_ARTICLES:
        db.exec("INSERT INTO cj_article (kind, title, level, body, owner, shared, demo) VALUES (%s,%s,%s,%s,'demo_t',1,1)",
                (kind, title, level, body))
    rows = []
    kinds = [("key", "kb-home", "字根鍵位：中排"), ("char", "c100", "常用字前 100"), ("word", "w1", "常用詞語"),
             ("punct", "p1", "標點符號"), ("article", "a1", "文章：春曉與靜夜思"), ("game", "space3d", "3D 字雨太空戰"),
             ("game", "mole", "字根打地鼠")]
    for k, (uid, _, role, _) in enumerate(DEMO_USERS):
        if role != "學生":
            continue
        base = 6 + k * 3                       # 每位學生起點不同
        for day in range(30, -1, -1):
            if rnd.random() < 0.35:
                continue
            t = (now - datetime.timedelta(days=day)).replace(hour=rnd.choice([9, 10, 13, 14, 15, 16, 19, 20]), minute=rnd.randint(0, 59), second=0, microsecond=0)
            if t > now:
                t = now - datetime.timedelta(minutes=rnd.randint(40, 90))
            grow = base + (30 - day) * (0.6 + k * 0.15)
            for _ in range(rnd.randint(1, 3)):
                kind, item, title = rnd.choice(kinds)
                secs = rnd.randint(60, 300)
                cpm = max(3.0, grow + rnd.uniform(-4, 4)) * (2.2 if kind == "key" else 1)
                correct = int(cpm * secs / 60)
                wrong = max(0, int(correct * rnd.uniform(0.01, 0.12)))
                acc = round(100.0 * correct / max(1, correct + wrong), 1)
                score = correct * 10 if kind == "game" else correct
                rows.append((uid, kind, item, title, correct + wrong, correct, wrong, secs, round(cpm, 1), acc, score,
                             "", 0, "{}", t))
            if day % 7 == 3:                    # 每週一次檢定
                cpm = max(5.0, grow + rnd.uniform(-3, 3))
                secs = 600
                correct = int(cpm * 10)
                wrong = int(correct * rnd.uniform(0.01, 0.06))
                net = (correct - wrong) / 10.0
                grade = _grade(net)
                rows.append((uid, "exam", "builtin-1", "內建試卷一：認識倉頡", correct + wrong, correct, wrong, secs,
                             round(net, 1), round(100.0 * correct / max(1, correct + wrong), 1), correct - wrong,
                             grade, int(net >= 20), "{}", t + datetime.timedelta(minutes=30)))
    db.exec_many("INSERT INTO cj_record (uid, kind, item, title, total, correct, wrong, seconds, cpm, accuracy, score, "
                 "grade, passed, detail, demo, at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,1,%s)", rows)
    weak = "曲苗陳清劇頡飛鳥龜興爾齊"
    db.exec_many("INSERT INTO cj_charstat (uid, ch, hits, misses) VALUES (%s,%s,%s,%s)",
                 [(u[0], ch, rnd.randint(2, 15), rnd.randint(2, 9)) for u in DEMO_USERS[1:] for ch in weak])
    return dict(users=len(DEMO_USERS), records=len(rows))


def _grade(cpm):
    g = ""
    for lv in DEFAULT_EXAM_RULE["levels"]:
        if cpm >= lv["cpm"]:
            g = lv["name"]
    return g or "未達入門"


def clear_demo(db):
    uids = [r["uid"] for r in db.rows("SELECT uid FROM sys_user WHERE demo=1")]
    db.exec("DELETE FROM cj_record WHERE demo=1")
    db.exec("DELETE FROM cj_article WHERE demo=1")
    for u in uids:
        db.exec("DELETE FROM cj_charstat WHERE uid=%s", (u,))
        db.exec("DELETE FROM cj_pref WHERE uid=%s", (u,))
        db.exec("DELETE FROM sys_user_perm WHERE uid=%s", (u,))
    db.exec("DELETE FROM sys_user WHERE demo=1")
    return len(uids)
