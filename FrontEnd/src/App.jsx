import { useState } from 'react';
import './App.css';
import { Line } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
} from 'chart.js';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
);


function App() {
  const [symbol, setSymbol] = useState('');
  const [stockData, setStockData] = useState(null);
  const [error, setError] = useState('');
  const chartData = stockData ? {
    labels: Object.keys(stockData.prices).sort(),

    datasets: [
      {
          label: `${stockData.symbol} Closing Price`,
          data: Object.keys(stockData.prices)
              .sort()
              .map(date => Number(stockData.prices[date]['4. close'])),

          borderColor: 'rgb(75, 192, 192)',
          backgroundColor: 'rgba(75, 192, 192, 0.2)',
          tension: 0.3
      }
    ]
  } : null;
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,

    plugins: {
        legend: {
            display: true
        },
        title: {
            display: true,
            text: 'Historical Stock Prices'
        }
    },

    scales: {
        x: {
            title: {
                display: true,
                text: 'Date'
            }
        },
        y: {
            title: {
                display: true,
                text: 'Closing Price ($)'
            }
        }
    }
  };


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
                          {(() => {
                              const dates = Object.keys(stockData.prices).sort().reverse();

                              const latestDate = dates[0];
                              const latestStock = stockData.prices[latestDate];

                              const previousDate = dates[1];
                              const previousStock = stockData.prices[previousDate];

                              const close = Number(latestStock['4. close']);
                              const previousClose = previousStock
                                  ? Number(previousStock['4. close'])
                                  : null;

                              const change = previousClose !== null
                                  ? close - previousClose
                                  : null;

                              const percentChange = previousClose
                                  ? (change / previousClose) * 100
                                  : null;

                              return (
                                  <div>
                                      <h3>{stockData.symbol}</h3>

                                      <h1>${close.toFixed(2)}</h1>

                                      <p>Latest available trading date: {latestDate}</p>

                                      {percentChange !== null && (
                                          <p>
                                              Daily change: {change >= 0 ? '+' : '-'}${Math.abs(change).toFixed(2)}
                                              ({change >= 0 ? '+' : ''}{percentChange.toFixed(2)}%)
                                          </p>
                                      )}

                                      <hr />

                                      <p>Opening Price: ${Number(latestStock['1. open']).toFixed(2)}</p>

                                      <p>Daily High: ${Number(latestStock['2. high']).toFixed(2)}</p>

                                      <p>Daily Low: ${Number(latestStock['3. low']).toFixed(2)}</p>

                                      <p>Closing Price: ${close.toFixed(2)}</p>

                                      <p>Volume: {Number(latestStock['5. volume']).toLocaleString()}</p>
                                  </div>
                              );
                          })()}
                      </div>
                  ) : (
                      <p>Search for a stock to see its information.</p>
                  )}
              </section>

                <section className="chart-section">
                    {chartData && (
                        <div className="chart-container">
                            <Line
                                data={chartData}
                                options={chartOptions}
                            />
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}

export default App;