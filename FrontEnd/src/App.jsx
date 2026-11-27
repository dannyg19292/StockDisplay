import { useState } from 'react';
import './App.css';


function App() {
  const [symbol, setSymbol] = useState('');
  const [stockData, setStockData] = useState(null);
  const [error, setError] = useState('');

  async function searchStock() {
    if (!symbol.trim()) {
        setError('Please enter a stock symbol.');
        return;
    }

    try {
        setError('');

        const response = await fetch(
            `/api/stock/${symbol.trim().toUpperCase()}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Unable to retrieve stock data.');
        }

        setStockData(data);

    } catch (error) {
        setStockData(null);
        setError(error.message);
    }
}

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
                        value ={symbol}
                        onChange={(event) => setSymbol(event.target.value)}
                    />

                    <button onClick={searchStock}>Search</button>
                    {error && <p className="error">{error}</p>}
                </section>

                <section className="stock-section">
                    <h2>Stock Information</h2>
                    {stockData ? (
                      <div>
                       <h3>{stockData.symbol}</h3> 
                       <p>Stock data retrieved successfully!</p>
                      </div>
                    ) : (
                      <p>Search for a stock to see its information.</p>
                    )}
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