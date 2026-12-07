import hashlib
import hmac
import json
import os
import re
import base64
from flask import Flask, request

from BackEnd.app import BASE_DIR


def valid_password(password,username, first_name, last_name):
	if password is None or len(password) < 8:
		return False

	if not re.search(r'[a-z]', password):
		return False

	if not re.search(r'[A-Z]', password):
		return False

	if not re.search(r'[0-9]', password):
		return False

	pw_lower = password.lower()

	if username.lower() in pw_lower:
		return False

	if first_name.lower() in pw_lower:
		return False

	if last_name.lower() in pw_lower:
		return False
	return True

def hash_password(password, salt):
	return hashlib.sha256((password + salt).encode('utf-8')).hexdigest()

def get_key():
	with open(os.path.join(BASE_DIR, 'key.txt'), 'r') as f:
		return f.readline().strip()

def b64(d):
	return base64.urlsafe_b64encode(json.dumps(d).encode('utf-8')).decode('utf-8')

def sign(signing_input):
	return hmac.new(get_key().encode('utf-8'), signing_input.encode('utf-8'), hashlib.sha256).hexdigest()

def make_jwt(username, moderator = False):
	header = b64({"alg": "HS256", "typ": "JWT"})
	p = {"username": username, "access": "True"}
	if moderator:
		p["moderator"] = "True"
	payload = b64(p)
	return header + "." + payload + "." + sign(header + "." + payload)

def verify_jwt(token):
	try:
		header, payload, sig = token.split('.')
		if not hmac.compare_digest(sig, sign(header + "." + payload)):
			return None
		data = json.loads(base64.urlsafe_b64decode(payload).decode('utf-8'))
		if data.get("access") != "True":
			return None
		return data
	except Exception:
		return None
