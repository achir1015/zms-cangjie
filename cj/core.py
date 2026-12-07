"""服務層：登入與權限、使用者、操作紀錄、單位設定、自訂文章與試卷、成績、熟練度、個人偏好。

所有規則都在服務層檢查（畫面只負責顯示），日後手機版透過 API 也共用同一套。
"""
import datetime
import json

from . import passwords
from .seed import DEFAULT_EXAM_RULE, FUNC_NAMES, FUNCS, LEVEL_NAMES, ROLES


class BizError(Exception):
    """可以直接顯示給使用者看的錯誤。"""


class Base:
    def __init__(self, db):
        self.db = db
        self.user = None
        self.perms = {}

    # ================================================================ 登入、權限、紀錄
    @property
    def uid(self):
        return self.user["uid"] if self.user else ""

    def has_users(self) -> bool:
        return bool(self.db.value("SELECT COUNT(*) FROM sys_user"))

    def login(self, uid, pw):
        u = self.db.row("SELECT * FROM sys_user WHERE uid=%s", ((uid or "").strip(),))
        if not u or not passwords.verify(pw, u["pw_hash"]):
            self.db.exec("INSERT INTO sys_audit_log (uid, action, detail) VALUES (%s, 'login_fail', '')", (uid or "",))
            raise BizError("帳號或密碼錯誤")
        if not u["active"]:
            raise BizError("此帳號已停用，請洽系統管理員")
        self.user = u
        self.perms = {r["func"]: r["lvl"] for r in self.db.rows("SELECT func, lvl FROM sys_user_perm WHERE uid=%s",
                                                                 (u["uid"],))}
        self.db.exec("UPDATE sys_user SET last_login=NOW() WHERE uid=%s", (u["uid"],))
        self.log("login", u["uid"])
        return u

    def logout(self):
        if self.user:
            self.log("logout", self.uid)
        self.user, self.perms = None, {}

    def level(self, func) -> int:
        if not self.user:
            return 0
        if self.user["is_admin"]:
            return 2
        return int(self.perms.get(func, 0))

    def can(self, func, lvl=1) -> bool:
        return self.level(func) >= lvl

    def need(self, func, lvl=2):
        if not self.can(func, lvl):
            raise BizError("您沒有「%s」的%s權限" % (FUNC_NAMES.get(func, func), LEVEL_NAMES.get(lvl, "")))

    def log(self, action, target="", detail=""):
        try:
            self.db.exec("INSERT INTO sys_audit_log (uid, action, target, detail) VALUES (%s, %s, %s, %s)",
                         (self.uid, action, str(target)[:80], str(detail)[:1000]))
        except Exception:
            pass

    # ================================================================ 使用者
    def users(self):
        rows = self.db.rows("SELECT uid, name, role, dept, is_admin, active, demo, last_login FROM sys_user ORDER BY demo, uid")
        perms = self.db.rows("SELECT uid, func, lvl FROM sys_user_perm")
        for u in rows:
            u["perms"] = {p["func"]: p["lvl"] for p in perms if p["uid"] == u["uid"]}
        return rows

    def user_options(self):
        return [(r["uid"], r["name"]) for r in
                self.db.rows("SELECT uid, name FROM sys_user WHERE active=1 ORDER BY uid")]

    def create_first_admin(self, uid, name, pw):
        if self.has_users():
            raise BizError("系統已有使用者")
        self._check_new_password(pw)
        self._insert_user(uid, name, pw, "系統管理員", True)

    def save_user(self, uid, name, role, is_admin, active, perms, pw=None, is_new=False, dept=""):
        self.need("SYS")
        uid = (uid or "").strip()
        if not uid or not (name or "").strip():
            raise BizError("帳號與姓名必填")
        if is_new:
            if self.db.value("SELECT 1 FROM sys_user WHERE uid=%s", (uid,)):
                raise BizError("帳號 %s 已存在" % uid)
            self._check_new_password(pw)
            self._insert_user(uid, name, pw, role, is_admin, perms, dept)
        else:
            if uid == self.uid and (not is_admin or not active) and self.user["is_admin"]:
                raise BizError("不能取消自己的管理員身分或停用自己")
            if (not is_admin or not active) and not self.db.value(
                    "SELECT COUNT(*) FROM sys_user WHERE is_admin=1 AND active=1 AND uid<>%s", (uid,)):
                raise BizError("至少要保留一位啟用中的系統管理員")
            self.db.exec("UPDATE sys_user SET name=%s, role=%s, dept=%s, is_admin=%s, active=%s WHERE uid=%s",
                         (name.strip(), role, dept or "", int(bool(is_admin)), int(bool(active)), uid))
            self._write_perms(uid, perms)
            if pw:
                self._check_new_password(pw)
                self.db.exec("UPDATE sys_user SET pw_hash=%s WHERE uid=%s", (passwords.make(pw), uid))
        self.log("user_save", uid, json.dumps({"role": role, "admin": bool(is_admin), "perms": perms},
                                               ensure_ascii=False))

    def _insert_user(self, uid, name, pw, role, is_admin, perms=None, dept=""):
        uid = (uid or "").strip()
        if not uid:
            raise BizError("請輸入帳號")
        self.db.exec("INSERT INTO sys_user (uid, name, pw_hash, role, dept, is_admin) VALUES (%s, %s, %s, %s, %s, %s)",
                     (uid, (name or uid).strip(), passwords.make(pw), role, dept or "", int(bool(is_admin))))
        self._write_perms(uid, perms if perms is not None else ROLES.get(role, {}))

    def _write_perms(self, uid, perms):
        self.db.exec("DELETE FROM sys_user_perm WHERE uid=%s", (uid,))
        self.db.exec_many("INSERT INTO sys_user_perm (uid, func, lvl) VALUES (%s, %s, %s)",
                          [(uid, f, int((perms or {}).get(f, 0))) for f, _, _ in FUNCS])

    @staticmethod
    def _check_new_password(pw):
        if len(pw or "") < 6:
            raise BizError("密碼至少 6 個字")

    def change_password(self, old, new):
        if not passwords.verify(old, self.db.value("SELECT pw_hash FROM sys_user WHERE uid=%s", (self.uid,))):
            raise BizError("舊密碼不正確")
        self._check_new_password(new)
        self.db.exec("UPDATE sys_user SET pw_hash=%s WHERE uid=%s", (passwords.make(new), self.uid))
        self.log("password", self.uid)

    def delete_user(self, uid):
        self.need("SYS")
        if uid == self.uid:
            raise BizError("不能刪除自己")
        if self.db.value("SELECT 1 FROM sys_audit_log WHERE uid=%s AND action NOT IN ('login','logout','login_fail') "
                         "LIMIT 1", (uid,)):
            raise BizError("此帳號已有操作紀錄，請改為「停用」以保留稽核軌跡")
        self.db.exec("DELETE FROM sys_user_perm WHERE uid=%s", (uid,))
        self.db.exec("DELETE FROM sys_user WHERE uid=%s", (uid,))
        self.log("user_delete", uid)

    def audit(self, limit=500, uid="", target=""):
        where, args = [], []
        if uid:
            where.append("uid=%s")
            args.append(uid)
        if target:
            where.append("target LIKE %s")
            args.append("%" + target + "%")
        sql = "SELECT * FROM sys_audit_log%s ORDER BY id DESC LIMIT %%s" % (
            (" WHERE " + " AND ".join(where)) if where else "")
        return self.db.rows(sql, tuple(args) + (limit,))

    # ================================================================ 單位設定、檢定規則
    def company(self):
        return self.db.row("SELECT * FROM sys_company WHERE id=1") or {}

    def save_company(self, name=None, out_dir=None):
        self.need("SYS")
        vals = {}
        if name is not None:
            vals["name"] = (name or "").strip()[:120]
        if out_dir is not None:
            vals["out_dir"] = (out_dir or "").strip()[:400]
        if vals:
            self.db.exec("UPDATE sys_company SET %s WHERE id=1" % ", ".join("%s=%%s" % k for k in vals),
                         tuple(vals.values()))
        self.log("company", "", json.dumps(vals, ensure_ascii=False))

    def exam_rule(self):
        try:
            r = json.loads(self.company().get("exam_rule") or "null")
        except ValueError:
            r = None
        return r if isinstance(r, dict) and r.get("levels") else dict(DEFAULT_EXAM_RULE)

    def save_exam_rule(self, rule):
        self.need("EXAM", 2)
        try:
            minutes = max(1, min(60, int(rule.get("minutes") or 10)))
            penalty = max(0.0, min(5.0, float(rule.get("penalty") or 0)))
            levels = [dict(name=str(l["name"]).strip()[:10], cpm=max(0, float(l["cpm"])))
                      for l in rule.get("levels") or [] if str(l.get("name", "")).strip()]
        except (TypeError, ValueError, KeyError):
            raise BizError("檢定規則格式不正確")
        if not levels:
            raise BizError("至少要有一個等級")
        levels.sort(key=lambda l: l["cpm"])
        names = [l["name"] for l in levels]
        r = dict(minutes=minutes, penalty=penalty, levels=levels,
                 **{"pass": rule.get("pass") if rule.get("pass") in names else names[0]})
        self.db.exec("UPDATE sys_company SET exam_rule=%s WHERE id=1", (json.dumps(r, ensure_ascii=False),))
        self.log("exam_rule", "", json.dumps(r, ensure_ascii=False))
        return r

    def out_dir(self):
        import os
        d = (self.company().get("out_dir") or "").strip()
        if not d:
            docs = os.path.join(os.path.expanduser("~"), "Documents")
            od = os.path.join(os.path.expanduser("~"), "OneDrive", "Documents")
            if os.path.isdir(od) and not os.path.isdir(docs):
                docs = od
            d = os.path.join(docs, "資料助秘倉頡")
        os.makedirs(d, exist_ok=True)
        return d

    # ================================================================ 自訂文章與檢定試卷
    def articles(self, kind=""):
        self.need("ART", 1)
        sql = ("SELECT a.id, a.kind, a.title, a.level, a.owner, u.name AS owner_name, a.shared, a.demo, "
               "CHAR_LENGTH(a.body) AS chars, a.updated_at FROM cj_article a LEFT JOIN sys_user u ON u.uid=a.owner "
               "WHERE (a.shared=1 OR a.owner=%s)")
        args = [self.uid]
        if kind:
            sql += " AND a.kind=%s"
            args.append(kind)
        rows = self.db.rows(sql + " ORDER BY a.kind, a.id", tuple(args))
        for r in rows:
            r["mine"] = r["owner"] == self.uid
            r["updated_at"] = r["updated_at"].strftime("%Y-%m-%d %H:%M") if r["updated_at"] else ""
        return rows

    def article(self, aid):
        self.need("ART", 1)
        a = self.db.row("SELECT * FROM cj_article WHERE id=%s", (int(aid),))
        if not a or not (a["shared"] or a["owner"] == self.uid):
            raise BizError("找不到這篇文章（可能已被刪除）")
        return dict(id=a["id"], kind=a["kind"], title=a["title"], level=a["level"], body=a["body"] or "",
                    shared=bool(a["shared"]), mine=a["owner"] == self.uid)

    def article_save(self, a):
        self.need("ART", 2)
        title = (a.get("title") or "").strip()[:120]
        body = (a.get("body") or "").strip()
        kind = a.get("kind") if a.get("kind") in ("article", "exam", "word") else "article"
        if not title or not body:
            raise BizError("標題與內文都要填")
        if len(body) > 200000:
            raise BizError("內文太長（最多 20 萬字）")
        vals = (kind, title, (a.get("level") or "")[:20], body, int(bool(a.get("shared", 1))))
        if a.get("id"):
            self.db.exec("UPDATE cj_article SET kind=%s, title=%s, level=%s, body=%s, shared=%s WHERE id=%s",
                         vals + (int(a["id"]),))
            self.log("article_save", a["id"], title)
            return int(a["id"])
        new_id = self.db.exec("INSERT INTO cj_article (kind, title, level, body, shared, owner) VALUES (%s,%s,%s,%s,%s,%s)",
                              vals + (self.uid,))
        self.log("article_new", new_id, title)
        return new_id

    def article_delete(self, aid):
        self.need("ART", 2)
        self.db.exec("DELETE FROM cj_article WHERE id=%s", (int(aid),))
        self.log("article_delete", aid)

    # ================================================================ 成績
    KINDS = ("key", "char", "word", "punct", "article", "game", "exam", "free")

    def record_save(self, r):
        kind = r.get("kind")
        if kind not in self.KINDS:
            raise BizError("成績種類不正確")
        self.need("GAME" if kind == "game" else "EXAM" if kind == "exam" else "LEARN", 1)

        def num(k, lo=0, hi=10 ** 7):
            try:
                return max(lo, min(hi, float(r.get(k) or 0)))
            except (TypeError, ValueError):
                return 0
        detail = r.get("detail") or {}
        rid = self.db.exec(
            "INSERT INTO cj_record (uid, kind, item, title, total, correct, wrong, seconds, cpm, accuracy, score, grade, "
            "passed, detail) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (self.uid, kind, str(r.get("item") or "")[:60], str(r.get("title") or "")[:120], int(num("total")),
             int(num("correct")), int(num("wrong")), int(num("seconds", 0, 86400)), round(num("cpm", 0, 99999), 1),
             round(num("accuracy", 0, 100), 1), int(num("score", -10 ** 7)), str(r.get("grade") or "")[:20],
             int(bool(r.get("passed"))), json.dumps(detail, ensure_ascii=False)[:20000]))
        stats = r.get("chars") or {}           # {字: [打對, 打錯]}
        rows = []
        for ch, hm in list(stats.items())[:3000]:
            try:
                rows.append((self.uid, str(ch)[:4], int(hm[0]), int(hm[1])))
            except (TypeError, ValueError, IndexError):
                continue
        self.db.exec_many("INSERT INTO cj_charstat (uid, ch, hits, misses) VALUES (%s,%s,%s,%s) ON DUPLICATE KEY "
                          "UPDATE hits=hits+VALUES(hits), misses=misses+VALUES(misses)", rows)
        if kind == "exam":
            self.log("exam", r.get("item"), "%s 每分鐘 %s 字 %s" % (r.get("title"), r.get("cpm"), r.get("grade")))
        return rid

    def _who(self, uid):
        """要看別人的成績需要「成績報表」維護等級（老師）。"""
        uid = uid or self.uid
        if uid != self.uid:
            self.need("RPT", 2)
        return uid

    def records(self, uid="", kind="", days=0, limit=500):
        where, args = [], []
        if uid == "*":
            self.need("RPT", 2)
        else:
            where.append("r.uid=%s")
            args.append(self._who(uid))
        if kind:
            where.append("r.kind=%s")
            args.append(kind)
        if days:
            where.append("r.at >= %s")
            args.append(datetime.datetime.now() - datetime.timedelta(days=int(days)))
        sql = ("SELECT r.id, r.uid, u.name, u.dept, r.kind, r.item, r.title, r.total, r.correct, r.wrong, r.seconds, "
               "r.cpm, r.accuracy, r.score, r.grade, r.passed, r.at FROM cj_record r LEFT JOIN sys_user u ON u.uid=r.uid"
               "%s ORDER BY r.at DESC LIMIT %%s" % ((" WHERE " + " AND ".join(where)) if where else ""))
        rows = self.db.rows(sql, tuple(args) + (int(limit),))
        for x in rows:
            x["at"] = x["at"].strftime("%Y-%m-%d %H:%M")
            x["cpm"] = float(x["cpm"])
            x["accuracy"] = float(x["accuracy"])
        return rows

    def summary(self, uid=""):
        uid = self._who(uid)
        tot = self.db.row("SELECT COUNT(*) AS n, COALESCE(SUM(correct),0) AS chars, COALESCE(SUM(seconds),0) AS secs "
                          "FROM cj_record WHERE uid=%s", (uid,))
        best = {r["kind"]: dict(cpm=float(r["cpm"] or 0), score=int(r["score"] or 0)) for r in self.db.rows(
            "SELECT kind, MAX(cpm) AS cpm, MAX(score) AS score FROM cj_record WHERE uid=%s GROUP BY kind", (uid,))}
        exam = self.db.row("SELECT grade, cpm, at FROM cj_record WHERE uid=%s AND kind='exam' ORDER BY cpm DESC LIMIT 1",
                           (uid,))
        daily = self.db.rows("SELECT DATE(at) AS d, ROUND(AVG(cpm),1) AS cpm, ROUND(AVG(accuracy),1) AS acc, "
                             "SUM(seconds) AS secs FROM cj_record WHERE uid=%s AND kind IN ('char','word','article','exam') "
                             "AND at >= %s GROUP BY DATE(at) ORDER BY d",
                             (uid, datetime.datetime.now() - datetime.timedelta(days=60)))
        for d in daily:
            d["d"] = d["d"].strftime("%m/%d")
            d["cpm"], d["acc"], d["secs"] = float(d["cpm"] or 0), float(d["acc"] or 0), int(d["secs"] or 0)
        return dict(count=int(tot["n"]), chars=int(tot["chars"]), seconds=int(tot["secs"]), best=best, daily=daily,
                    exam=dict(grade=exam["grade"], cpm=float(exam["cpm"]), at=exam["at"].strftime("%Y-%m-%d"))
                    if exam else None)

    def weak_chars(self, uid="", limit=40):
        uid = self._who(uid)
        return [r["ch"] for r in self.db.rows(
            "SELECT ch FROM cj_charstat WHERE uid=%s AND misses>0 ORDER BY misses/(hits+misses) DESC, misses DESC "
            "LIMIT %s", (uid, int(limit)))]

    def ranking(self, kind="exam", days=30, dept=""):
        """班級排行：每人在期間內的最佳成績（老師看全部；學生只能看自己班的排行）。"""
        if not self.can("RPT", 2):
            dept = self.user.get("dept") or "\x00"
        args = [kind, datetime.datetime.now() - datetime.timedelta(days=int(days or 30))]
        sql = ("SELECT r.uid, u.name, u.dept, MAX(r.cpm) AS cpm, MAX(r.score) AS score, COUNT(*) AS n, "
               "ROUND(AVG(r.accuracy),1) AS acc FROM cj_record r JOIN sys_user u ON u.uid=r.uid "
               "WHERE r.kind=%s AND r.at >= %s")
        if dept:
            sql += " AND u.dept=%s"
            args.append(dept)
        rows = self.db.rows(sql + " GROUP BY r.uid, u.name, u.dept ORDER BY cpm DESC, score DESC LIMIT 100", tuple(args))
        for r in rows:
            r["cpm"], r["acc"], r["score"] = float(r["cpm"] or 0), float(r["acc"] or 0), int(r["score"] or 0)
        return rows

    def depts(self):
        return [r["dept"] for r in self.db.rows("SELECT DISTINCT dept FROM sys_user WHERE dept<>'' ORDER BY dept")]

    def record_delete(self, rid):
        r = self.db.row("SELECT uid FROM cj_record WHERE id=%s", (int(rid),))
        if not r:
            return
        if r["uid"] != self.uid:
            self.need("RPT", 2)
        self.db.exec("DELETE FROM cj_record WHERE id=%s", (int(rid),))
        self.log("record_delete", rid)

    # ================================================================ 虛擬範例
    def demo_make(self):
        self.need("SYS")
        from .seed import make_demo
        r = make_demo(self.db)
        self.log("demo_make", "", json.dumps(r))
        return r

    def demo_clear(self):
        self.need("SYS")
        from .seed import clear_demo
        n = clear_demo(self.db)
        self.log("demo_clear", "", str(n))
        return n

    # ================================================================ 個人偏好
    def pref(self, patch=None):
        r = self.db.row("SELECT data FROM cj_pref WHERE uid=%s", (self.uid,))
        cur = json.loads(r["data"]) if r and r["data"] else {}
        if patch:
            cur.update(patch)
            self.db.exec("REPLACE INTO cj_pref (uid, data) VALUES (%s, %s)", (self.uid, json.dumps(cur, ensure_ascii=False)))
        return cur
