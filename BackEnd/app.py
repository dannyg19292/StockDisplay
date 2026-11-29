import requests
import re
import sqlite3
from watchlist import get_watchlist, add_stock, remove_stock
from flask import Flask, jsonify, request
from stockAPI import get_stock_data

app = Flask(__name__)

@app.route('/')
def home():
    return "This App is running"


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

if __name__ == "__main__":
    app.run(debug=True)