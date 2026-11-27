import './App.css';

function App() {
    return (
        <div className="dashboard">
            <header className="header">
                <h1>StockDisplay</h1>
                <p>Stock Market Dashboard</p>
            </header>

            <main className="main-content">
                <section className="search-section">
                    <h2>Search Stocks</h2>

                    <input
                        type="text"
                        placeholder="Enter stock symbol (ex: AAPL)"
                    />

                    <button>Search</button>
                </section>

                <section className="stock-section">
                    <h2>Stock Information</h2>
                    <p>Search for a stock to see its information.</p>
                </section>

                <section className="chart-section">
                    <h2>Stock Price History</h2>
                    <p>Your stock chart will appear here.</p>
                </section>
            </main>
        </div>
    );
}

export default App;