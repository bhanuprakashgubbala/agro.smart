"""Database connection and query helpers for AgroConnect."""
import os
import sqlite3

HERE = os.path.dirname(os.path.abspath(__file__))
UPLOADS_DIR = os.path.join(HERE, "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)


def get_db_path() -> str:
    return os.getenv("DB_PATH", os.path.join(HERE, "agroconnect.db"))


def conn() -> sqlite3.Connection:
    c = sqlite3.connect(get_db_path(), check_same_thread=False)
    c.row_factory = sqlite3.Row
    return c


def q(sql: str, a: tuple = (), one: bool = False):
    c = conn()
    try:
        rows = [dict(r) for r in c.execute(sql, a).fetchall()]
        c.commit()
        return (rows[0] if rows else None) if one else rows
    finally:
        c.close()


def ex(sql: str, a: tuple = ()) -> int:
    c = conn()
    try:
        cur = c.execute(sql, a)
        c.commit()
        return cur.lastrowid
    finally:
        c.close()


def notify(user_id: int, msg: str, kind: str = "info") -> int:
    return ex(
        "INSERT INTO notifications(user_id, kind, msg) VALUES(?, ?, ?)",
        (user_id, kind, msg),
    )


def init_db():
    from seed import seed

    c = conn()
    try:
        with open(os.path.join(HERE, "schema.sql"), "r", encoding="utf-8") as f:
            c.executescript(f.read())
        seed(c)
    finally:
        c.close()
