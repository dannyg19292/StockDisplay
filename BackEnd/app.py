import os
import requests
import re
import sqlite3
import secrets
from watchlist import get_watchlist, add_stock, remove_stock
from flask import Flask, json, jsonify, request
from stockAPI import get_stock_data
from user import valid_password, hash_password, make_jwt, verify_jwt
app = Flask(__name__)


db_name = "user.db"
sql_file = "user.sql"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, db_name)
SQL_PATH = os.path.join(BASE_DIR, sql_file)

# def create_user_db():
# 	conn = sqlite3.connect(db_name)
	
# 	with open(sql_file, 'r') as sql_startup:
# 		init_db = sql_startup.read()
# 	cursor = conn.cursor()
# 	cursor.executescript(init_db)
# 	conn.commit()
# 	conn.close()
# 	global db_flag
# 	db_flag = True
# 	return conn

def get_user_db():
	first = not os.path.exists(DB_PATH)
	conn = sqlite3.connect(DB_PATH)
	try:
		if first:
			with open(SQL_PATH, 'r') as f:
				conn.executescript(f.read())
			conn.commit()
		conn.execute("PRAGMA foreign_keys = ON")
	except Exception:
		conn.close()
		raise
	return conn



@app.route('/api/stock/<symbol>', methods=['GET'])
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
    return jsonify({
        "symbols": get_watchlist()
    })

@app.route('/api/watchlist', methods=['POST'])
def add_to_watchlist():
    data = request.get_json()

    if not data or not data.get('symbol'):
        return jsonify({"error": "Missing 'symbol' in request body"}), 400

    symbol = data['symbol'].upper()
    if not re.match(r"^[A-Z]{1,5}$", symbol):
        return jsonify({"error": "Invalid stock symbol"}), 400

    try:
        add_stock(symbol)

    except sqlite3.IntegrityError:
        return jsonify({"error": "Stock is already in your watchlist."}), 409

    return jsonify({
        "message": f"{symbol} added to watchlist.",
        "symbols": get_watchlist()
    }), 201


@app.route('/api/watchlist/<symbol>', methods=['DELETE'])
def remove_from_watchlist(symbol):
    symbol = symbol.upper()
    remove_stock(symbol)
    return jsonify({
        "message": f"{symbol} removed from watchlist.",
        "symbols": get_watchlist()
    })


@app.route('/login', methods=['POST'])
def login():
	username = request.form['username']
	password = request.form['password']
	conn = get_user_db()
	try:
		cur = conn.cursor()
		cur.execute("SELECT salt, password_hash FROM users WHERE username = ?", (username,))
		row = cur.fetchone()
		conn.close()
		if row and hash_password(password, row[0]) == row[1]:
			return json.dumps({"status": 1, "jwt": make_jwt(username)})
		return json.dumps({"status": 2, "jwt": "NULL"})
	except Exception:
		conn.close()
		raise

@app.route('/clear', methods=['GET'])
def clear():
	# Wipes every account, so it only exists while running in debug mode.
	if not app.debug:
		return json.dumps({"status": 2}), 404
	if os.path.exists(DB_PATH):
		os.remove(DB_PATH)
	return json.dumps({"status": 1})


@app.route('/create_user', methods=['POST'])
def create_user():
	first_name = request.form['first_name']
	last_name = request.form['last_name']
	username = request.form['username']
	email = request.form['email_address']
	password = request.form['password']
	salt = secrets.token_hex(16)

	fail = lambda code: json.dumps({"status": code, "pass_hash": "NULL"})

	conn = get_user_db()
	try:
		cur = conn.cursor()

		cur.execute("SELECT 1 FROM users WHERE username = ?", (username,))
		if cur.fetchone():
			conn.close()
			return fail(2)

		cur.execute("SELECT 1 FROM users WHERE email_address = ?", (email,))
		if cur.fetchone():
			conn.close()
			return fail(3)

		if not valid_password(password, username, first_name, last_name):
			conn.close()
			return fail(4)

		pass_hash = hash_password(password, salt)
		cur.execute(
			"INSERT INTO users (first_name, last_name, username, email_address, salt, password_hash) "
			"VALUES (?, ?, ?, ?, ?, ?)",
			(first_name, last_name, username, email, salt, pass_hash))
		cur.execute(
			"INSERT INTO password_history (username, password_hash) VALUES (?, ?)",
			(username, pass_hash))
		conn.commit()
		conn.close()
		return json.dumps({"status": 1, "pass_hash": pass_hash})
	except Exception:
		conn.close()
		raise

@app.route('/', methods=(['GET']))
def index():
	conn = get_user_db()
	cursor = conn.cursor()
	cursor.execute("SELECT * FROM test;")
	result = cursor.fetchall()
	conn.close()

	return result

@app.route('/test_get', methods=(['GET']))
def test_get():
	result = request.args.get('numbers')

	return result

@app.route('/test_post', methods=(['POST']))
def test_post():
	result = request.form

	return result

@app.route('/view', methods=['POST'])
def view():
	username = verify_jwt(request.form.get('jwt', ''))
	if username is None:
		return json.dumps({"status": 2, "data": "NULL"})
	conn = get_user_db()
	try:
		cur = conn.cursor()
		cur.execute("SELECT username, email_address, first_name, last_name "
		            "FROM users WHERE username = ?", (username,))
		row = cur.fetchone()
		conn.close()
		if row is None:
			return json.dumps({"status": 2, "data": "NULL"})
		return json.dumps({"status": 1, "data": {
			"username": row[0], "email_address": row[1],
			"first_name": row[2], "last_name": row[3]}})
	except Exception:
		conn.close()
		raise

@app.route('/update', methods=['POST'])
def update():
	token_user = verify_jwt(request.form.get('jwt', ''))
	if token_user is None:
		return json.dumps({"status": 3})
 
	conn = get_user_db()
	try:
		cur = conn.cursor()
		cur.execute("SELECT user_id, first_name, last_name, salt, password_hash "
		            "FROM users WHERE username = ?", (token_user,))
		user = cur.fetchone()
		if user is None:
			conn.close()
			return json.dumps({"status": 3})
		user_id, first, last, salt, cur_hash = user
 
		if 'new_username' in request.form:
			old = request.form.get('username')
			new = request.form['new_username']
			if old != token_user:
				conn.close()
				return json.dumps({"status": 2})
			cur.execute("SELECT 1 FROM users WHERE username = ?", (new,))
			if cur.fetchone():
				conn.close()
				return json.dumps({"status": 2})
			cur.execute("UPDATE users SET username = ? WHERE user_id = ?", (new, user_id))
			cur.execute("UPDATE password_history SET username = ? WHERE username = ?", (new, old))
		else:
			old_pw = request.form.get('password')
			new_pw = request.form['new_password']
			if hash_password(old_pw, salt) != cur_hash:
				conn.close()
				return json.dumps({"status": 2})
			if not valid_password(new_pw, token_user, first, last):
				conn.close()
				return json.dumps({"status": 2})
			new_hash = hash_password(new_pw, salt)
			cur.execute("SELECT 1 FROM password_history WHERE username = ? AND password_hash = ?",
			            (token_user, new_hash))
			if cur.fetchone():
				conn.close()
				return json.dumps({"status": 2})
			cur.execute("UPDATE users SET password_hash = ? WHERE user_id = ?", (new_hash, user_id))
			cur.execute("INSERT INTO password_history (username, password_hash) VALUES (?, ?)",
			            (token_user, new_hash))
 
		conn.commit()
		conn.close()
		return json.dumps({"status": 1})
	except Exception:
		conn.close()
		raise


if __name__ == "__main__":
    app.run(debug=True)