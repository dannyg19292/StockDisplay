import base64
import hashlib
import hmac
import json
import os
import re
from pathlib import Path

# user.py is in the Backend directory. Keep key.txt alongside this file.
BASE_DIR = Path(__file__).resolve().parent


def valid_password(password, username, first_name, last_name):
    if password is None or len(password) < 8:
        return False

    if not re.search(r"[a-z]", password):
        return False
    if not re.search(r"[A-Z]", password):
        return False
    if not re.search(r"[0-9]", password):
        return False

    password_lower = password.lower()
    for value in (username, first_name, last_name):
        value_lower = (value or "").lower()
        if value_lower and value_lower in password_lower:
            return False

    return True


def hash_password(password, salt):
    return hashlib.sha256((password + salt).encode("utf-8")).hexdigest()


def get_key():
    key_path = BASE_DIR / "key.txt"
    with key_path.open("r", encoding="utf-8") as key_file:
        key = key_file.readline().strip()
    if not key:
        raise ValueError("JWT signing key is empty.")
    return key


def b64(data):
    encoded = base64.urlsafe_b64encode(
        json.dumps(data, separators=(",", ":")).encode("utf-8")
    ).decode("utf-8")
    return encoded.rstrip("=")


def sign(signing_input):
    return hmac.new(
        get_key().encode("utf-8"),
        signing_input.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()


def make_jwt(username, moderator=False):
    header = b64({"alg": "HS256", "typ": "JWT"})
    payload_data = {"username": username, "access": "True"}
    if moderator:
        payload_data["moderator"] = "True"

    payload = b64(payload_data)
    signing_input = header + "." + payload
    return signing_input + "." + sign(signing_input)


def verify_jwt(token):
    try:
        header, payload, signature = token.split(".")
        signing_input = header + "." + payload

        if not hmac.compare_digest(signature, sign(signing_input)):
            return None

        # Restore base64 padding before decoding.
        padded_payload = payload + "=" * (-len(payload) % 4)
        data = json.loads(
            base64.urlsafe_b64decode(padded_payload).decode("utf-8")
        )

        if data.get("access") != "True":
            return None
        if not isinstance(data.get("username"), str):
            return None

        return data
    except (ValueError, TypeError, json.JSONDecodeError):
        return None
    except Exception:
        # Invalid token or missing key should fail authentication closed.
        return None
