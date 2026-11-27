import requests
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

if __name__ == "__main__":
    app.run(debug=True)