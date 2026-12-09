"""Authentication, password hashing, session expiry, and RBAC dependencies."""
import hashlib
import secrets
import time
from typing import Optional
from fastapi import Depends, Header, HTTPException
from db import q, ex

SESSION_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


def hash_password(pw: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    expires_at = time.time() + SESSION_TTL_SECONDS
    ex("INSERT INTO sessions(token, user_id, expires_at) VALUES(?, ?, ?)", (token, user_id, expires_at))
    return token


def pub_user(u: dict) -> dict:
    keys = (
        "id", "uid", "name", "role", "email", "phone", "location",
        "experience_years", "plan", "rate", "skills", "rating",
        "verified", "available", "active"
    )
    return {k: u.get(k) for k in keys}


def current_user(authorization: Optional[str] = Header(None)):
    tok = (authorization or "").replace("Bearer ", "").strip()
    if not tok:
        raise HTTPException(401, "Not authenticated")
    row = q(
        "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
        (tok,),
        one=True,
    )
    if not row:
        raise HTTPException(401, "Invalid or expired session")
    if row["expires_at"] < time.time():
        ex("DELETE FROM sessions WHERE token = ?", (tok,))
        raise HTTPException(401, "Session expired")
    if not row["active"]:
        raise HTTPException(403, "Account disabled by administrator")
    return row


def require_roles(*allowed_roles: str):
    def dep(u=Depends(current_user)):
        if u["role"] not in allowed_roles:
            raise HTTPException(403, f"Access denied for role '{u['role']}'")
        return u
    return dep


def farm_for_user(u: dict, fid: int) -> dict:
    f = q("SELECT * FROM farms WHERE id = ?", (fid,), one=True)
    if not f:
        raise HTTPException(404, "Farm not found")
    if u["role"] not in ("admin", "expert") and f["owner_id"] != u["id"]:
        raise HTTPException(403, "Not your farm")
    return f
