import os
import requests
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

API_KEY = os.getenv("ALPHAVANTAGE_API_KEY")

def get_stock_data(symbol):
    url = "https://www.alphavantage.co/query"

    params = {
        "function": "TIME_SERIES_DAILY",
        "symbol": symbol,
        "apikey": API_KEY
    }

    response = requests.get(url, params=params, timeout=15)
    response.raise_for_status()

    data = response.json()

    if "Error Message" in data:
        raise ValueError(data["Error Message"])

    if "Time Series (Daily)" not in data:
        raise ValueError(data.get("Note", data.get("Information",
                                                  "Stock data unavailable")))

    return data["Time Series (Daily)"]

# stock_data = get_stock_data("AAPL")

# print(stock_data)