import os
import requests
import re
import sqlite3
import secrets
from watchlist import get_watchlist, add_stock, remove_stock
from flask import Flask, json, jsonify, request
from stockAPI import get_stock_data
from user import valid_password, hash_password, make_jwt, verify_jwt
app = Flask(__name__, static_folder="dist", static_url_path="")


db_name = "user.db"
sql_file = "user.sql"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, db_name)
SQL_PATH = os.path.join(BASE_DIR, sql_file)


def get_user_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        with open(SQL_PATH, "r") as f:
            conn.executescript(f.read())
    except Exception:
        conn.close()
        raise
    return conn

def get_token_username(token):
    payload = verify_jwt(token or "")
    if not isinstance(payload, dict):
        return None
    username = payload.get("username")
    return username if isinstance(username, str) and username else None

def json_status(status, **extra):
	return jsonify({"status": status, **extra})


def current_user_id(conn):
    header = request.headers.get("Authorization", "")
    token = header[7:] if header.startswith("Bearer ") else ""
    username = get_token_username(token)
    if username is None:
        return None
    row = conn.execute(
        "SELECT user_id FROM users WHERE username = ?", (username,)
    ).fetchone()
    return row["user_id"] if row else None


@app.get("/")
def index():
    return app.send_static_file("index.html")

@app.route('/api/stock/<symbol>')
def stock_information(symbol):
    try:
        data = get_stock_data(symbol.upper())
        return jsonify({
            "symbol": symbol.upper(),
            "prices": data 
            })
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except requests.RequestException:
        return jsonify({"error": "Stock provider unavailable"}), 502

@app.route('/api/watchlist', methods=['GET'])
def watchlist():
    conn = get_user_db()
    try:
        user_id = current_user_id(conn)
        if user_id is None:
            return jsonify({"error": "Unauthorized"}), 401
        return jsonify({"symbols": get_watchlist(conn, user_id)})
    finally:
        conn.close()

@app.route('/api/watchlist', methods=['POST'])
def add_to_watchlist():
    data = request.get_json(silent=True)
    if not data or not data.get('symbol'):
        return jsonify({"error": "Missing 'symbol' in request body"}), 400

    symbol = data['symbol'].upper()
    if not re.fullmatch(r"[A-Z]{1,5}", symbol):
        return jsonify({"error": "Invalid stock symbol"}), 400

    conn = get_user_db()
    try:
        user_id = current_user_id(conn)
        if user_id is None:
            return jsonify({"error": "Unauthorized"}), 401
        try:
            add_stock(conn, user_id, symbol)
        except sqlite3.IntegrityError:
            return jsonify({"error": "Stock is already in your watchlist."}), 409
        return jsonify({
            "message": f"{symbol} added to watchlist.",
            "symbols": get_watchlist(conn, user_id)
        }), 201
    finally:
        conn.close()

@app.route('/api/watchlist/<symbol>', methods=['DELETE'])
def remove_from_watchlist(symbol):
    symbol = symbol.upper()
    conn = get_user_db()
    try:
        user_id = current_user_id(conn)
        if user_id is None:
            return jsonify({"error": "Unauthorized"}), 401
        remove_stock(conn, user_id, symbol)
        return jsonify({
            "message": f"{symbol} removed from watchlist.",
            "symbols": get_watchlist(conn, user_id)
        })
    finally: conn.close()



@app.post('/login')
def login():
	username = request.form['username']
	password = request.form['password']
	if not username or not password:
		return json_status(2, jwt="NULL")
	conn = get_user_db()
	try:
		row = conn.execute(
			"SELECT salt, password_hash FROM users WHERE username = ?",
            (username,)).fetchone()
		if row and hash_password(password, row["salt"]) == row["password_hash"]:
			return json_status(1, jwt=make_jwt(username))
		return json_status(2, jwt="NULL")
	finally:
		conn.close()

@app.delete("/clear")
def clear():
    conn = get_user_db()
    try:
        user_id = current_user_id(conn)
        if user_id is None:
            return json_status(2), 401

        conn.execute("DELETE FROM users WHERE user_id = ?", (user_id,))
        conn.commit()
        return json_status(1)
    finally:
        conn.close()


@app.post("/create_user")
def create_user():
    first_name = request.form.get("first_name", "").strip()
    last_name = request.form.get("last_name", "").strip()
    username = request.form.get("username", "").strip()
    email = request.form.get("email_address", "").strip().lower()
    password = request.form.get("password", "")

    def fail(status):
        return json_status(status, pass_hash="NULL")

    if not all([first_name, last_name, username, email, password]):
        return fail(5)

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        return fail(6)

    if not valid_password(password, username, first_name, last_name):
        return fail(4)

    # Generate salt on the server; ignore any salt supplied by the browser.
    import secrets
    salt = secrets.token_hex(16)
    pass_hash = hash_password(password, salt)

    conn = get_user_db()
    try:
        existing_username = conn.execute(
            "SELECT 1 FROM users WHERE username = ?", (username,)
        ).fetchone()
        if existing_username:
            return fail(2)

        existing_email = conn.execute(
            "SELECT 1 FROM users WHERE email_address = ?", (email,)
        ).fetchone()
        if existing_email:
            return fail(3)

        cursor = conn.execute(
            """
            INSERT INTO users
                (first_name, last_name, username, email_address, salt, password_hash)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (first_name, last_name, username, email, salt, pass_hash)
        )
        user_id = cursor.lastrowid

        conn.execute(
            "INSERT INTO password_history (user_id, password_hash) VALUES (?, ?)",
            (user_id, pass_hash)
        )
        conn.commit()
        return json_status(1, pass_hash=pass_hash)
    except sqlite3.IntegrityError:
        conn.rollback()
        # A concurrent signup may have inserted the username/email after our checks.
        username_exists = conn.execute(
            "SELECT 1 FROM users WHERE username = ?", (username,)
        ).fetchone()
        return fail(2 if username_exists else 3)
    finally:
        conn.close()


@app.post("/view")
def view():
    username = get_token_username(request.form.get("jwt", ""))
    if username is None:
        return json_status(2, data="NULL")

    conn = get_user_db()
    try:
        row = conn.execute(
            """
            SELECT username, email_address, first_name, last_name
            FROM users WHERE username = ?
            """,
            (username,)
        ).fetchone()

        if row is None:
            return json_status(2, data="NULL")

        return json_status(1, data={
            "username": row["username"],
            "email_address": row["email_address"],
            "first_name": row["first_name"],
            "last_name": row["last_name"]
        })
    finally:
        conn.close()

@app.post("/update")
def update():
    token_username = get_token_username(request.form.get("jwt", ""))
    if token_username is None:
        return json_status(3)

    conn = get_user_db()
    try:
        user = conn.execute(
            """
            SELECT user_id, first_name, last_name, salt, password_hash
            FROM users WHERE username = ?
            """,
            (token_username,)
        ).fetchone()

        if user is None:
            return json_status(3)

        user_id = user["user_id"]
        first_name = user["first_name"]
        last_name = user["last_name"]
        salt = user["salt"]
        current_hash = user["password_hash"]

        if "new_username" in request.form:
            old_username = request.form.get("username", "").strip()
            new_username = request.form.get("new_username", "").strip()

            if old_username != token_username or not new_username:
                return json_status(2)

            exists = conn.execute(
                "SELECT 1 FROM users WHERE username = ?", (new_username,)
            ).fetchone()
            if exists:
                return json_status(2)

            conn.execute(
                "UPDATE users SET username = ? WHERE user_id = ?",
                (new_username, user_id)
            )
            conn.commit()
            return json_status(1, jwt=make_jwt(new_username))

        old_password = request.form.get("password", "")
        new_password = request.form.get("new_password", "")

        if hash_password(old_password, salt) != current_hash:
            return json_status(2)

        if not valid_password(new_password, token_username, first_name, last_name):
            return json_status(2)

        new_hash = hash_password(new_password, salt)
        used_before = conn.execute(
            """
            SELECT 1 FROM password_history
            WHERE user_id = ? AND password_hash = ?
            """,
            (user_id, new_hash)
        ).fetchone()
        if used_before:
            return json_status(2)

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE user_id = ?",
            (new_hash, user_id)
        )
        conn.execute(
            "INSERT INTO password_history (user_id, password_hash) VALUES (?, ?)",
            (user_id, new_hash)
        )
        conn.commit()
        return json_status(1)
    except sqlite3.IntegrityError:
        conn.rollback()
        return json_status(2)
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(debug=True)