#!/usr/bin/env python
# Copyright 2026 Epimystic. SPDX-License-Identifier: Apache-2.0
"""The server of Vessel.

It keeps and passes on what the members seal on their own devices.  It never
holds an origin or any key, never reads a message, a name, a title or a file,
and cannot.  The members' devices do not trust it: they check what it hands
them and refuse what does not close.

It uses only what ships with Python; no outside packages.

    python vessel/server.py          run on 127.0.0.1:8795, data in vessel/data
    python vessel/server.py --port N --data FOLDER
"""
import argparse
import json
import os
import re
import secrets
import shutil
import signal
import sqlite3
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True     # leave no cache folder beside the code
import formation  # noqa: E402

WEB = os.path.join(HERE, "web")
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/app.js": ("app.js", "text/javascript; charset=utf-8"),
    "/app.css": ("app.css", "text/css; charset=utf-8"),
    "/formation.js": ("formation.js", "text/javascript; charset=utf-8"),
}
HEADERS = {
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; "
                               "connect-src 'self'; base-uri 'none'; "
                               "form-action 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}

# Limits on what the server takes in.
CHUNK = 256 * 1024                 # plain bytes in one file chunk
SEALED_CHUNK = CHUNK + 56
MAX_FILE = 200 * 1024 * 1024
MAX_JSON = 1024 * 1024
MAX_SEALED_HEX = 2 * 64 * 1024     # one message, sealed, in hex
MAX_MEMBERS = 200
SESSION_IDLE = 12 * 3600
WRONG_LIMIT, WRONG_WAIT = 5, 15 * 60
RATE_PER_MIN = 900
WAIT = 25

ID = re.compile(r"^[0-9a-f]{16}$")
HEX = re.compile(r"^(?:[0-9a-f]{2})+$")
MOVED = "the vessel has moved on; try again"
SCHEMA = 2                         # the shape of the store; raised when that shape changes

lock = threading.RLock()
changed = threading.Condition(lock)
sessions = {}        # token -> [member id, last used]
wrong = {}           # address -> [count, first time]
rate = {}            # token -> [minute, count]
behind_tunnel = False


class Refuse(Exception):
    def __init__(self, code, why):
        super().__init__(why)
        self.code, self.why = code, why


class Store:
    def __init__(self, folder):
        self.folder = folder
        self.files = os.path.join(folder, "files")
        os.makedirs(self.files, exist_ok=True)
        self.db = sqlite3.connect(os.path.join(folder, "vessel.db"), check_same_thread=False,
                                  isolation_level=None)
        tables = [r[0] for r in self.db.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
        if tables and self.db.execute("PRAGMA user_version").fetchone()[0] != SCHEMA:
            begun = "meta" in tables and self.db.execute("SELECT v FROM meta WHERE k='begun'").fetchone() == ("1",)
            if begun:
                raise SystemExit("This data folder holds a vessel begun under an earlier Vessel. It is left "
                                 "untouched. Start with another --data folder.")
            for t in tables:        # never begun: nothing in it but an unused setup code
                self.db.execute(f"DROP TABLE {t}")
        self.db.execute(f"PRAGMA user_version = {SCHEMA}")
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
            CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY, verify TEXT, owner INT,
                active INT, joined INT);
            -- what the one who began the vessel sealed for one member about another:
            -- the key the two share, and the other's name
            CREATE TABLE IF NOT EXISTS intros(member TEXT, about TEXT, sealed TEXT,
                PRIMARY KEY(member, about));
            CREATE TABLE IF NOT EXISTS conversations(id TEXT PRIMARY KEY, title TEXT,
                created_by TEXT, created INT, gen INT, rekey_due INT);
            CREATE TABLE IF NOT EXISTS conv_members(conv TEXT, member TEXT,
                PRIMARY KEY(conv, member));
            -- a generation of a conversation: one key, made by one of its people for a
            -- stated set of people
            CREATE TABLE IF NOT EXISTS cgens(conv TEXT, gen INT, giver TEXT, members TEXT,
                PRIMARY KEY(conv, gen));
            -- that key, sealed for one of them (kind g), or an earlier key sealed for
            -- someone added later so they can read back (kind h)
            CREATE TABLE IF NOT EXISTS cgrants(conv TEXT, gen INT, member TEXT, giver TEXT,
                kind TEXT, sealed TEXT, PRIMARY KEY(conv, gen, member));
            CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, conv TEXT,
                author TEXT, gen INT, kind TEXT, sealed TEXT, witness TEXT, file TEXT,
                created INT, deleted INT DEFAULT 0, rev INT);
            CREATE INDEX IF NOT EXISTS messages_conv ON messages(conv, id);
            CREATE INDEX IF NOT EXISTS messages_rev ON messages(rev);
            CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, conv TEXT, author TEXT,
                chunks INT, size INT, created INT);
        """)
        if self.get("begun") is None:
            self.fresh()

    def fresh(self):
        for k, v in (("begun", "0"), ("rev", "0"), ("state_rev", "0")):
            self.put(k, v)
        code = secrets.token_hex(16)
        self.put("setup_code", code)
        with open(os.path.join(self.folder, "setup_code.txt"), "w", encoding="utf-8") as f:
            f.write(code + "\n")

    def get(self, k):
        row = self.db.execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone()
        return row[0] if row else None

    def num(self, k):
        return int(self.get(k) or 0)

    def put(self, k, v):
        self.db.execute("INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",
                        (k, str(v)))

    def q(self, sql, *args):
        return self.db.execute(sql, args).fetchall()

    def run(self, sql, *args):
        return self.db.execute(sql, args)

    def bump(self, state=False):
        rev = self.num("rev") + 1
        self.put("rev", rev)
        if state:
            self.put("state_rev", rev)
        changed.notify_all()
        return rev

    def file_folder(self, file_id):
        return os.path.join(self.files, file_id)

    def drop_file(self, file_id):
        if file_id and ID.match(file_id):
            shutil.rmtree(self.file_folder(file_id), ignore_errors=True)
            self.run("DELETE FROM files WHERE id=?", file_id)

    def people(self, conv):
        return sorted(r[0] for r in self.q("SELECT member FROM conv_members WHERE conv=?", conv))

    def drop_conversation(self, conv):
        for (file_id,) in self.q("SELECT id FROM files WHERE conv=?", conv):
            self.drop_file(file_id)
        for table in ("messages", "conv_members", "cgens", "cgrants"):
            self.run(f"DELETE FROM {table} WHERE conv=?", conv)
        self.run("DELETE FROM conversations WHERE id=?", conv)

    def depart(self, conv, member):
        """One person goes out of one conversation.  Those who stay must make a
        new key, because the one who went still holds the old one."""
        self.run("DELETE FROM conv_members WHERE conv=? AND member=?", conv, member)
        self.run("DELETE FROM cgrants WHERE conv=? AND member=?", conv, member)
        if self.people(conv):
            self.run("UPDATE conversations SET rekey_due=1 WHERE id=?", conv)
        else:
            self.drop_conversation(conv)

    def release(self, member):
        """A member leaves or is released: their key opens nothing here any more,
        and they go out of every conversation."""
        self.run("UPDATE members SET active=0 WHERE id=?", member)
        self.run("DELETE FROM intros WHERE member=?", member)
        for (conv,) in self.q("SELECT conv FROM conv_members WHERE member=?", member):
            self.depart(conv, member)
        for token in [t for t, s in sessions.items() if s[0] == member]:
            del sessions[token]
        self.bump(state=True)

    def end(self):
        """The end: everything of the vessel is deleted from the store.  Its sealed
        forms can stay in the free room of the file until that is written over."""
        sessions.clear()
        for table in ("members", "intros", "conversations", "conv_members", "cgens", "cgrants",
                      "messages", "files", "meta"):
            self.run(f"DELETE FROM {table}")
        shutil.rmtree(self.files, ignore_errors=True)
        os.makedirs(self.files, exist_ok=True)
        self.fresh()
        changed.notify_all()


def is_hex(v, max_len, exact=None):
    return (isinstance(v, str) and HEX.match(v) is not None and len(v) <= max_len
            and (exact is None or len(v) == exact))


def is_id(v):
    return isinstance(v, str) and ID.match(v) is not None


def need(ok, why="that request is not well formed", code=400):
    if not ok:
        raise Refuse(code, why)


def sealed_for(ids, given, max_len=1024):
    """given must be a sealed form for exactly each of ids."""
    return (isinstance(given, dict) and set(given) == set(ids)
            and all(is_hex(v, max_len) for v in given.values()))


class Handler(BaseHTTPRequestHandler):
    server_version = "Vessel"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    store = None

    def log_message(self, *args):
        pass

    # ---- plumbing ----------------------------------------------------------

    def address(self):
        """Who is asking.  The word of a header is taken only when the server
        was told it sits behind a tunnel that sets it."""
        peer = self.client_address[0]
        if behind_tunnel and peer in ("127.0.0.1", "::1"):
            return self.headers.get("CF-Connecting-IP") or peer
        return peer

    def send(self, code, body=b"", kind="application/json"):
        """Keep the answer; it is written once the store is no longer held."""
        self._out = (code, body, kind)

    def write(self, code, body=b"", kind="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, separators=(",", ":")).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        for k, v in HEADERS.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def read_body(self, limit):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise Refuse(400, "no length given")
        if n < 0 or n > limit:
            self.close_connection = True
            raise Refuse(413, "that is larger than the vessel takes")
        return self.rfile.read(n) if n else b""

    def json(self):
        try:
            data = json.loads(self._body or b"{}")
        except ValueError:
            raise Refuse(400, "that request is not well formed")
        need(isinstance(data, dict))
        return data

    def member(self):
        token = self.headers.get("X-Vessel-Session") or ""
        now = time.time()
        s = sessions.get(token)
        if not s or now - s[1] > SESSION_IDLE:
            sessions.pop(token, None)
            rate.pop(token, None)
            raise Refuse(401, "not entered")
        s[1] = now
        minute = int(now // 60)
        r = rate.setdefault(token, [minute, 0])
        if r[0] != minute:
            r[0], r[1] = minute, 0
        r[1] += 1
        if r[1] > RATE_PER_MIN:
            raise Refuse(429, "too many requests; wait a minute")
        return s[0]

    def is_owner(self, member):
        return bool(self.store.q("SELECT 1 FROM members WHERE id=? AND owner=1", member))

    def owner_only(self, member):
        need(self.is_owner(member), "only the one who began the vessel can do that", 403)

    def in_conv(self, member, conv):
        need(is_id(conv))
        need(self.store.q("SELECT 1 FROM conv_members WHERE conv=? AND member=?", conv, member),
             "no such conversation", 404)

    def actives(self):
        return {r[0] for r in self.store.q("SELECT id FROM members WHERE active=1")}

    def handle_one(self, routes, limit=0):
        """Read what was sent, act while holding the store, answer after."""
        url = urlparse(self.path)
        self._out, self._body = (500, {"error": "the vessel failed"}, "application/json"), b""
        try:
            if limit:
                self._body = self.read_body(limit)
            with lock:
                for pattern, fn in routes:
                    m = re.fullmatch(pattern, url.path)
                    if m:
                        fn(url, *m.groups())
                        break
                else:
                    raise Refuse(404, "nothing here")
        except Refuse as r:
            self._out = (r.code, {"error": r.why}, "application/json")
        except (BrokenPipeError, ConnectionError):
            return
        except Exception:  # noqa: BLE001  the server never explains itself to a stranger
            self._out = (500, {"error": "the vessel failed"}, "application/json")
        try:
            self.write(*self._out)
        except (BrokenPipeError, ConnectionError):
            pass

    def do_GET(self):
        url = urlparse(self.path)
        if url.path in STATIC:
            name, kind = STATIC[url.path]
            with open(os.path.join(WEB, name), "rb") as f:
                return self.write(200, f.read(), kind)
        self.handle_one([
            (r"/api/hello", self.hello),
            (r"/api/sync", self.sync),
            (r"/api/messages", self.history),
            (r"/api/files/([0-9a-f]{16})/(\d{1,5})", self.chunk_get),
        ])

    def do_POST(self):
        self.handle_one([
            (r"/api/begin", self.begin),
            (r"/api/enter", self.enter),
            (r"/api/out", self.out),
            (r"/api/members", self.member_add),
            (r"/api/members/remove", self.member_remove),
            (r"/api/exit", self.exit),
            (r"/api/conversations", self.conv_new),
            (r"/api/conversations/rekey", self.conv_rekey),
            (r"/api/conversations/leave", self.conv_leave),
            (r"/api/messages", self.message_new),
            (r"/api/messages/delete", self.message_delete),
            (r"/api/files", self.file_new),
            (r"/api/end", self.end),
        ], MAX_JSON)

    def do_PUT(self):
        self.handle_one([(r"/api/files/([0-9a-f]{16})/(\d{1,5})", self.chunk_put)], SEALED_CHUNK)

    # ---- beginning and entering -------------------------------------------

    def hello(self, url):
        self.send(200, {"begun": self.store.get("begun") == "1", "chunk": CHUNK, "max_file": MAX_FILE})

    def slow_down(self):
        w = wrong.get(self.address())
        if w and w[0] >= WRONG_LIMIT:
            if time.time() - w[1] < WRONG_WAIT:
                raise Refuse(429, "too many wrong tries; wait fifteen minutes")
            del wrong[self.address()]

    def note_wrong(self):
        w = wrong.setdefault(self.address(), [0, time.time()])
        w[0] += 1

    def begin(self, url):
        st, d = self.store, self.json()
        self.slow_down()
        need(st.get("begun") != "1", "this vessel has already begun", 409)
        if not formation.same(str(d.get("code", "")).strip().encode(), st.get("setup_code").encode()):
            self.note_wrong()
            raise Refuse(403, "that is not the setup code")
        need(is_id(d.get("id")) and is_hex(d.get("verify"), 112, 112) and is_hex(d.get("intro"), 1024))
        st.run("INSERT INTO members VALUES(?,?,1,1,?)", d["id"], d["verify"], int(time.time()))
        st.run("INSERT INTO intros VALUES(?,?,?)", d["id"], d["id"], d["intro"])
        st.put("begun", 1)
        st.run("DELETE FROM meta WHERE k='setup_code'")
        try:
            os.remove(os.path.join(st.folder, "setup_code.txt"))
        except OSError:
            pass
        st.bump(state=True)
        self.send(200, {"ok": True})

    def enter(self, url):
        st, d = self.store, self.json()
        self.slow_down()
        need(is_id(d.get("id")) and is_hex(d.get("access"), 112, 112))
        row = st.q("SELECT verify FROM members WHERE id=? AND active=1", d["id"])
        mark = formation.form(bytes.fromhex(d["access"])).hex()
        if not row or not formation.same(mark.encode(), row[0][0].encode()):
            self.note_wrong()
            raise Refuse(403, "that key does not open this vessel")
        now = time.time()                  # let go of what has run out
        for old in [t for t, used in sessions.items() if now - used[1] > SESSION_IDLE]:
            sessions.pop(old, None)
            rate.pop(old, None)
        for addr in [a for a, w in wrong.items() if now - w[1] > WRONG_WAIT]:
            wrong.pop(addr, None)
        token = secrets.token_hex(32)
        sessions[token] = [d["id"], time.time()]
        self.send(200, {"session": token})

    def out(self, url):
        token = self.headers.get("X-Vessel-Session") or ""
        sessions.pop(token, None)
        rate.pop(token, None)
        self.send(200, {"ok": True})

    # ---- what a member is handed -------------------------------------------

    def state(self, me):
        st = self.store
        convs = []
        for cid, title, by, gen, due in st.q(
                "SELECT c.id, c.title, c.created_by, c.gen, c.rekey_due FROM conversations c "
                "JOIN conv_members m ON m.conv=c.id WHERE m.member=? ORDER BY c.created, c.id", me):
            sets = {g: (giver, json.loads(members)) for g, giver, members in
                    st.q("SELECT gen, giver, members FROM cgens WHERE conv=?", cid)}
            keys = []
            for g, giver, kind, sealed in st.q(
                    "SELECT gen, giver, kind, sealed FROM cgrants WHERE conv=? AND member=? ORDER BY gen", cid, me):
                keys.append({"gen": g, "giver": giver, "kind": kind, "sealed": sealed,
                             "members": sets[g][1] if kind == "g" else None})
            convs.append({"id": cid, "title": title, "by": by, "gen": gen, "rekey_due": bool(due),
                          "members": st.people(cid), "keys": keys})
        return {
            "me": me,
            "members": [{"id": i, "owner": bool(o), "active": bool(a)}
                        for i, o, a in st.q("SELECT id, owner, active FROM members ORDER BY joined, id")],
            "intros": [{"about": a, "sealed": s} for a, s in st.q("SELECT about, sealed FROM intros WHERE member=?", me)],
            "conversations": convs,
        }

    @staticmethod
    def message_row(r):
        try:
            witness = json.loads(r[6]) if r[6] else {}
        except ValueError:
            witness = {}
        return {"id": r[0], "conv": r[1], "author": r[2], "gen": r[3], "kind": r[4], "sealed": r[5],
                "witness": witness, "at": r[7], "deleted": bool(r[8])}

    COLS = "id, conv, author, gen, kind, sealed, witness, created, deleted"

    def sync(self, url):
        st, me = self.store, self.member()
        token = self.headers.get("X-Vessel-Session")
        query = parse_qs(url.query)
        try:
            since = int(query.get("rev", ["0"])[0])
        except ValueError:
            raise Refuse(400, "that request is not well formed")
        if query.get("wait") and st.num("rev") <= since:
            changed.wait_for(lambda: st.num("rev") > since or token not in sessions, timeout=WAIT)
            need(token in sessions, "not entered", 401)
        out = {"rev": st.num("rev"), "messages": []}
        if since == 0 or st.num("state_rev") > since:
            out["state"] = self.state(me)
        if since:
            out["messages"] = [self.message_row(r) for r in st.q(
                f"SELECT {self.COLS} FROM messages WHERE rev>? AND conv IN "
                "(SELECT conv FROM conv_members WHERE member=?) ORDER BY id", since, me)]
        self.send(200, out)

    def history(self, url):
        st, me = self.store, self.member()
        conv = parse_qs(url.query).get("conv", [""])[0]
        self.in_conv(me, conv)
        self.send(200, {"messages": [self.message_row(r) for r in st.q(
            f"SELECT {self.COLS} FROM messages WHERE conv=? ORDER BY id", conv)]})

    # ---- members -----------------------------------------------------------

    def member_add(self, url):
        """The one who began the vessel introduces a new member to everyone, and
        everyone to the new member.  The server only keeps the sealed forms."""
        st, me, d = self.store, self.member(), self.json()
        self.owner_only(me)
        new = d.get("id")
        need(is_id(new) and is_hex(d.get("verify"), 112, 112))
        need(not st.q("SELECT 1 FROM members WHERE id=?", new), "that member already exists", 409)
        actives = self.actives()
        need(len(actives) < MAX_MEMBERS, "the vessel is full", 409)
        need(sealed_for(actives, d.get("intros")) and sealed_for(actives | {new}, d.get("own")), MOVED, 409)
        st.run("INSERT INTO members VALUES(?,?,0,1,?)", new, d["verify"], int(time.time()))
        for other, sealed in d["intros"].items():
            st.run("INSERT INTO intros VALUES(?,?,?)", other, new, sealed)
        for other, sealed in d["own"].items():
            st.run("INSERT INTO intros VALUES(?,?,?)", new, other, sealed)
        st.bump(state=True)
        self.send(200, {"ok": True})

    def member_remove(self, url):
        st, me, d = self.store, self.member(), self.json()
        self.owner_only(me)
        need(is_id(d.get("id")) and d["id"] != me)
        need(st.q("SELECT 1 FROM members WHERE id=? AND active=1", d["id"]), "no such member", 404)
        st.release(d["id"])
        self.send(200, {"ok": True})

    def exit(self, url):
        st, me = self.store, self.member()
        need(not self.is_owner(me), "the one who began the vessel ends it instead", 409)
        st.release(me)
        self.send(200, {"ok": True})

    def end(self, url):
        st, me, d = self.store, self.member(), self.json()
        self.owner_only(me)
        need(d.get("confirm") == "end")
        st.end()
        print("The vessel was ended. New setup code:", st.get("setup_code"), flush=True)
        self.send(200, {"ok": True})

    # ---- conversations -----------------------------------------------------

    def a_set(self, ids, me):
        """A sorted list of active members with no one twice, that includes me."""
        need(isinstance(ids, list) and 0 < len(ids) <= MAX_MEMBERS and all(is_id(i) for i in ids))
        need(ids == sorted(set(ids)) and me in ids)
        need(set(ids) <= self.actives(), "no such member", 404)
        return ids

    def conv_new(self, url):
        st, me, d = self.store, self.member(), self.json()
        need(is_id(d.get("id")) and is_hex(d.get("title"), 2048))
        need(not st.q("SELECT 1 FROM conversations WHERE id=?", d["id"]), "that conversation already exists", 409)
        people = self.a_set(d.get("members"), me)
        need(sealed_for(people, d.get("keys")))
        st.run("INSERT INTO conversations VALUES(?,?,?,?,0,0)", d["id"], d["title"], me, int(time.time()))
        st.run("INSERT INTO cgens VALUES(?,?,?,?)", d["id"], 0, me, json.dumps(people))
        for m in people:
            st.run("INSERT INTO conv_members VALUES(?,?)", d["id"], m)
            st.run("INSERT INTO cgrants VALUES(?,?,?,?,?,?)", d["id"], 0, m, me, "g", d["keys"][m])
        st.bump(state=True)
        self.send(200, {"ok": True})

    def conv_rekey(self, url):
        """One of the people of a conversation gives it a new key, for those who
        are still in it and for anyone they are adding.  Nobody is removed here:
        people go out only by leaving or by being released."""
        st, me, d = self.store, self.member(), self.json()
        conv = d.get("conv")
        self.in_conv(me, conv)
        gen, due = st.q("SELECT gen, rekey_due FROM conversations WHERE id=?", conv)[0]
        need(d.get("gen") == gen + 1, MOVED, 409)
        people = self.a_set(d.get("members"), me)
        now = st.people(conv)
        added = sorted(set(people) - set(now))
        need(set(people) >= set(now), MOVED, 409)
        need(due or added, "nothing has changed", 409)
        need(sealed_for(people, d.get("keys")))
        history = d.get("history", {})
        need(isinstance(history, dict) and set(history) == set(added))
        gens = [str(g) for g in range(gen + 1)]
        for m in added:
            need(sealed_for(gens, history[m]))
        st.run("INSERT INTO cgens VALUES(?,?,?,?)", conv, gen + 1, me, json.dumps(people))
        for m in added:
            st.run("INSERT INTO conv_members VALUES(?,?)", conv, m)
            for g in gens:
                st.run("INSERT INTO cgrants VALUES(?,?,?,?,?,?)", conv, int(g), m, me, "h", history[m][g])
        for m in people:
            st.run("INSERT INTO cgrants VALUES(?,?,?,?,?,?)", conv, gen + 1, m, me, "g", d["keys"][m])
        st.run("UPDATE conversations SET gen=?, rekey_due=0 WHERE id=?", gen + 1, conv)
        st.bump(state=True)
        self.send(200, {"ok": True})

    def conv_leave(self, url):
        st, me, d = self.store, self.member(), self.json()
        self.in_conv(me, d.get("conv"))
        st.depart(d["conv"], me)
        st.bump(state=True)
        self.send(200, {"ok": True})

    # ---- messages and files ------------------------------------------------

    def message_new(self, url):
        st, me, d = self.store, self.member(), self.json()
        conv = d.get("conv")
        self.in_conv(me, conv)
        need(d.get("kind") in ("text", "file") and is_hex(d.get("sealed"), MAX_SEALED_HEX) and len(d["sealed"]) >= 112)
        witness = d.get("witness")
        need(isinstance(witness, dict) and len(witness) <= MAX_MEMBERS
             and all(is_id(k) and is_hex(v, 56, 56) for k, v in witness.items()))
        gen, due = st.q("SELECT gen, rekey_due FROM conversations WHERE id=?", conv)[0]
        need(d.get("gen") == gen and not due, MOVED, 409)
        file_id = None
        if d["kind"] == "file":
            file_id = d.get("file")
            need(is_id(file_id))
            row = st.q("SELECT chunks FROM files WHERE id=? AND conv=? AND author=?", file_id, conv, me)
            need(row, "no such file", 404)
            need(not st.q("SELECT 1 FROM messages WHERE file=?", file_id), "that file is already placed", 409)
            need(len(os.listdir(st.file_folder(file_id))) == row[0][0], "the file is not complete", 409)
        rev = st.bump()
        cur = st.run("INSERT INTO messages(conv, author, gen, kind, sealed, witness, file, created, rev) "
                     "VALUES(?,?,?,?,?,?,?,?,?)", conv, me, gen, d["kind"], d["sealed"],
                     json.dumps(witness, separators=(",", ":")), file_id, int(time.time()), rev)
        self.send(200, {"id": cur.lastrowid})

    def message_delete(self, url):
        st, me, d = self.store, self.member(), self.json()
        need(isinstance(d.get("id"), int))
        row = st.q("SELECT conv, author, file FROM messages WHERE id=? AND deleted=0", d["id"])
        need(row, "no such message", 404)
        conv, author, file_id = row[0]
        self.in_conv(me, conv)
        need(author == me or self.is_owner(me), "only its author can remove it", 403)
        st.drop_file(file_id)
        # the words go; the moment stays, so a removal is seen as a removal and not as a hole
        st.run("UPDATE messages SET deleted=1, sealed=substr(sealed, 1, 56), witness='', file=NULL, rev=? "
               "WHERE id=?", st.bump(), d["id"])
        self.send(200, {"ok": True})

    def file_new(self, url):
        st, me, d = self.store, self.member(), self.json()
        self.in_conv(me, d.get("conv"))
        size, chunks = d.get("size"), d.get("chunks")
        need(isinstance(size, int) and isinstance(chunks, int) and 0 <= size <= MAX_FILE,
             "that file is larger than the vessel takes", 413)
        need(chunks == max(1, -(-size // CHUNK)))
        file_id = secrets.token_hex(8)
        os.makedirs(st.file_folder(file_id))
        st.run("INSERT INTO files VALUES(?,?,?,?,?,?)", file_id, d["conv"], me, chunks, size, int(time.time()))
        self.send(200, {"id": file_id})

    def chunk_put(self, url, file_id, n):
        st, me = self.store, self.member()
        row = st.q("SELECT chunks FROM files WHERE id=? AND author=?", file_id, me)
        need(row and int(n) < row[0][0], "no such file", 404)
        need(not st.q("SELECT 1 FROM messages WHERE file=?", file_id), "that file is already placed", 409)
        need(len(self._body) >= 56)
        with open(os.path.join(st.file_folder(file_id), str(int(n))), "wb") as f:
            f.write(self._body)
        self.send(200, {"ok": True})

    def chunk_get(self, url, file_id, n):
        st, me = self.store, self.member()
        row = st.q("SELECT conv FROM files WHERE id=?", file_id)
        need(row, "no such file", 404)
        self.in_conv(me, row[0][0])
        path = os.path.join(st.file_folder(file_id), str(int(n)))
        need(os.path.isfile(path), "no such file", 404)
        with open(path, "rb") as f:
            self.send(200, f.read(), "application/octet-stream")


def main():
    global behind_tunnel
    ap = argparse.ArgumentParser(description="The server of Vessel.")
    ap.add_argument("--port", type=int, default=8795)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--data", default=os.path.join(HERE, "data"))
    ap.add_argument("--behind-tunnel", action="store_true",
                    help="take the asker's address from the header CF-Connecting-IP (only when it really is behind a "
                         "Cloudflare tunnel)")
    args = ap.parse_args()
    behind_tunnel = args.behind_tunnel
    os.makedirs(args.data, exist_ok=True)
    Handler.store = Store(args.data)
    if Handler.store.get("begun") != "1":
        print("This vessel has not begun. Setup code:", Handler.store.get("setup_code"), flush=True)
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.daemon_threads = True
    print(f"Vessel is at http://{args.host}:{args.port}", flush=True)
    def stop(*_):
        raise KeyboardInterrupt

    for name in ("SIGTERM", "SIGBREAK"):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), stop)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        # a clean stop: the store is closed, which folds its journal back into it
        server.server_close()
        with lock:
            Handler.store.db.close()
        print("Vessel has stopped.", flush=True)


if __name__ == "__main__":
    main()
