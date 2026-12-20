

def get_watchlist(conn, user_id):
    rows = conn.execute(
        "SELECT symbol FROM watchlist WHERE user_id = ? ORDER BY symbol",
        (user_id,)
    ).fetchall()
    return [row["symbol"] for row in rows]


def add_stock(conn, user_id, symbol):
    # Raises sqlite3.IntegrityError if this user already has the symbol.
    conn.execute(
        "INSERT INTO watchlist (user_id, symbol) VALUES (?, ?)",
        (user_id, symbol)
    )
    conn.commit()


def remove_stock(conn, user_id, symbol):
    conn.execute(
        "DELETE FROM watchlist WHERE user_id = ? AND symbol = ?",
        (user_id, symbol)
    )
    conn.commit()

