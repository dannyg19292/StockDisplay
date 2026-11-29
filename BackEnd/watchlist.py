import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("watchlist.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def initialize_database():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS watchlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol TEXT UNIQUE NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

def get_watchlist():
    conn = get_connection()
    rows = conn.execute("SELECT symbol FROM watchlist ORDER BY symbol").fetchall()
    conn.close()
    return [row["symbol"] for row in rows]

def add_stock(symbol):
    conn = get_connection()
    try:
        conn.execute("INSERT INTO watchlist (symbol) VALUES (?)", (symbol,))
        conn.commit()
    except sqlite3.IntegrityError:
        pass  # Ignore if the stock is already in the watchlist
    finally:
        conn.close()

def remove_stock(symbol):
    conn = get_connection()
    conn.execute("DELETE FROM watchlist WHERE symbol = ?", (symbol,))
    conn.commit()
    conn.close()

initialize_database()

