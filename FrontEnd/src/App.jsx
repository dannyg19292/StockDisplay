import './App.css';
import Login from './Login';
import { Line } from 'react-chartjs-2';
import { useState, useEffect } from 'react';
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

function Dashboard({ token, onLogout }) {
  // Sent with every watchlist request so the backend knows which user this is.
  const authHeaders = { Authorization: `Bearer ${token}` };

  const [symbol, setSymbol] = useState('');
  const [stockData, setStockData] = useState(null);
  const [error, setError] = useState('');
  const [timeRange, setTimeRange] = useState('1M');
  const [isLoading, setIsLoading] = useState(false);
  const [watchlist, setWatchlist] = useState([]);
  const [watchlistError, setWatchlistError] = useState('');
  // strores prices and daily changes
  const [watchlistPrices, setWatchlistPrices] = useState({});
  // tracks whether the watchlist is loading or not
  const [isWatchlistLoading, setIsWatchlistLoading] = useState(false);
  // makes it refresh
  const [watchlistRefresh, setWatchlistRefresh] = useState(0);

  const allDates = stockData
    ? Object.keys(stockData.prices).sort()
    : [];

  const rangeDays = {
    '1W': 7,
    '1M': 30,
    '3M': 90,
    '6M': 180
  };

  const filteredDates = allDates.length > 0
    ? allDates.slice(
        -rangeDays[timeRange] > -allDates.length
          ? -rangeDays[timeRange]
          : undefined
      )
    : [];

  const dates = filteredDates;

  const closingPrices = stockData
    ? dates.map(date => Number(stockData.prices[date]['4. close']))
    : [];

  const isPositive =
    closingPrices.length > 1 &&
    closingPrices[closingPrices.length - 1] >= closingPrices[0];

  const chartData = stockData
    ? {
        labels: dates.map(date => {
          const [year, month, day] = date.split('-');

          return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
          ).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
          });
        }),

        datasets: [
          {
            label: `${stockData.symbol} Closing Price`,
            data: closingPrices,

            borderColor: isPositive
              ? 'rgb(74, 222, 128)'
              : 'rgb(248, 113, 113)',

            backgroundColor: isPositive
              ? 'rgba(74, 222, 128, 0.12)'
              : 'rgba(248, 113, 113, 0.12)',

            borderWidth: 2.5,
            pointRadius: 0,
            pointHoverRadius: 6,
            tension: 0.3,
            fill: true
          }
        ]
      }
    : null;

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,

    interaction: {
      intersect: false,
      mode: 'index'
    },

    plugins: {
      legend: {
        display: false
      },

      title: {
        display: true,
        text: `${stockData?.symbol} Stock Price History`,
        font: {
          size: 18,
          weight: 'bold'
        },
        color: '#f8fafc',
        padding: 20
      },

      tooltip: {
        backgroundColor: '#101827',
        padding: 12,

        callbacks: {
          label: function (context) {
            return `Price: $${context.parsed.y.toFixed(2)}`;
          }
        }
      }
    },

    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          color: '#94a3b8'
        }
      },

      y: {
        beginAtZero: false,

        grid: {
          color: 'rgba(148, 163, 184, 0.15)'
        },

        ticks: {
          color: '#94a3b8',

          callback: function (value) {
            return '$' + value;
          }
        }
      }
    }
  };

  useEffect(() => {
    // Set by the cleanup below, so an outdated run is ignored.
    let cancelled = false;

    async function loadWatchlist() {
      try {
        const response = await fetch('/api/watchlist', {
          headers: authHeaders
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load watchlist.');
        }

        if (!cancelled) {
          setWatchlist(data.symbols);
        }
      } catch (error) {
        if (!cancelled) {
          setWatchlistError(error.message);
        }
      }
    }

    loadWatchlist();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadStockPrices() {
      if (watchlist.length === 0) {
        setWatchlistPrices({});
        setIsWatchlistLoading(false);
        return;
      }

      try {
        setIsWatchlistLoading(true);

        const results = [];

        for (const symbol of watchlist) {
          // Wait 1.2 seconds before every request, including the first.
          await new Promise(resolve => setTimeout(resolve, 1200));

          // Stop if a newer load has replaced this one.
          if (cancelled) {
            return;
          }

          try {
            const response = await fetch(`/api/stock/${symbol}`);
            const data = await response.json();

            if (!response.ok) {
              throw new Error(
                data.error || 'Unable to retrieve stock.'
              );
            }

            const dates = Object.keys(data.prices).sort();

            if (dates.length === 0) {
              throw new Error('No price history available.');
            }

            const latestDate = dates[dates.length - 1];
            const previousDate = dates[dates.length - 2];

            const latestPrice = Number(
              data.prices[latestDate]['4. close']
            );

            const previousPrice = previousDate
              ? Number(data.prices[previousDate]['4. close'])
              : null;

            const change = previousPrice !== null
              ? latestPrice - previousPrice
              : null;

            const percentChange = previousPrice
              ? (change / previousPrice) * 100
              : null;

            results.push([
              symbol,
              {
                price: latestPrice,
                change: change,
                percentChange: percentChange,
                error: null
              }
            ]);
          } catch (error) {
            results.push([
              symbol,
              {
                error: error.message
              }
            ]);
          }
        }

        if (!cancelled) {
          setWatchlistPrices(Object.fromEntries(results));
        }
      } finally {
        if (!cancelled) {
          setIsWatchlistLoading(false);
        }
      }
    }

    loadStockPrices();

    return () => {
      cancelled = true;
    };
  }, [watchlist, watchlistRefresh]);

  async function searchStock() {
    if (!symbol.trim()) {
      setError('Please enter a stock symbol.');
      return;
    }

    try {
      setIsLoading(true);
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
    } finally {
      setIsLoading(false);
    }
  }

  async function addToWatchlist() {
    if (!stockData) {
      return;
    }

    try {
      setWatchlistError('');

      const response = await fetch('/api/watchlist', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        },

        body: JSON.stringify({
          symbol: stockData.symbol
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to add stock.');
      }

      setWatchlist(data.symbols);
    } catch (error) {
      setWatchlistError(error.message);
    }
  }

  async function removeFromWatchlist(symbol) {
    try {
      setWatchlistError('');

      const response = await fetch(`/api/watchlist/${symbol}`, {
        method: 'DELETE',
        headers: authHeaders
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to remove stock.');
      }

      setWatchlist(data.symbols);
    } catch (error) {
      setWatchlistError(error.message);
    }
  }

  return (
    <div className="dashboard">
      <header className="header">
        <div>
          <h1>StockDisplay</h1>
          <p>Stock Market Dashboard</p>
        </div>

        <button className="logout-button" onClick={onLogout}>
          Log out
        </button>
      </header>

      <main className="main-content">
        <section className="search-section">
          <h2>Search Stocks</h2>

          <div className="search-row">
            <input
              type="text"
              placeholder="Enter stock symbol (ex: AAPL)"
              value={symbol}
              onChange={(event) => setSymbol(event.target.value)}
            />

            <button onClick={searchStock} disabled={isLoading}>
              {isLoading ? 'Loading...' : 'Search'}
            </button>
          </div>

          {isLoading && (
            <p className="status-text">Retrieving stock information...</p>
          )}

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
                    <div className="stock-summary">
                      <div>
                        <h3 className="stock-symbol">{stockData.symbol}</h3>

                        <h1 className="stock-price">${close.toFixed(2)}</h1>

                        {percentChange !== null && (
                          <p
                            className={
                              change >= 0
                                ? 'positive-change'
                                : 'negative-change'
                            }
                          >
                            {change >= 0 ? '+' : '-'}${Math.abs(change).toFixed(2)}
                            {' ('}
                            {change >= 0 ? '+' : ''}
                            {percentChange.toFixed(2)}%
                            {')'}
                          </p>
                        )}

                        <p className="stock-date">
                          Latest available trading date: {latestDate}
                        </p>
                      </div>

                      <button onClick={addToWatchlist}>
                        Add to Watchlist
                      </button>
                    </div>

                    <div className="stats-grid">
                      <div className="stat-card">
                        <span className="stat-label">Opening price</span>
                        <span className="stat-value">
                          ${Number(latestStock['1. open']).toFixed(2)}
                        </span>
                      </div>

                      <div className="stat-card">
                        <span className="stat-label">Daily high</span>
                        <span className="stat-value">
                          ${Number(latestStock['2. high']).toFixed(2)}
                        </span>
                      </div>

                      <div className="stat-card">
                        <span className="stat-label">Daily low</span>
                        <span className="stat-value">
                          ${Number(latestStock['3. low']).toFixed(2)}
                        </span>
                      </div>

                      <div className="stat-card">
                        <span className="stat-label">Volume</span>
                        <span className="stat-value">
                          {Number(latestStock['5. volume']).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <p>Search for a stock to see its information.</p>
          )}
        </section>

        <div className="content-grid">
          <section className="chart-section">
            <h2>Stock Price History</h2>

            <div className="time-range-buttons">
              {['1W', '1M', '3M', '6M'].map(range => (
                <button
                  key={range}
                  className={timeRange === range ? 'active' : ''}
                  onClick={() => setTimeRange(range)}
                  disabled={!stockData}
                >
                  {range}
                </button>
              ))}
            </div>

            {chartData ? (
              <div className="chart-container">
                <Line data={chartData} options={chartOptions} />
              </div>
            ) : (
              <p>Search for a stock to view its price history.</p>
            )}
          </section>

          <section className="watchlist-section">
            <div className="watchlist-header">
              <h2>My Watchlist</h2>

              <button
                onClick={() => setWatchlistRefresh(prev => prev + 1)}
                disabled={isWatchlistLoading || watchlist.length === 0}
              >
                {isWatchlistLoading ? 'Loading...' : 'Refresh Prices'}
              </button>
            </div>

            {watchlistError && <p className="error">{watchlistError}</p>}

            {watchlist.length > 0 ? (
              <div className="watchlist-items">
                {watchlist.map(symbol => {
                  const stock = watchlistPrices[symbol];

                  return (
                    <div className="watchlist-item" key={symbol}>
                      <div className="watchlist-stock">
                        <h3>{symbol}</h3>

                        {stock ? (
                          stock.error ? (
                            <p className="error">{stock.error}</p>
                          ) : (
                            <div className="watchlist-price">
                              <h3>${stock.price.toFixed(2)}</h3>

                              {stock.percentChange !== null && (
                                <p
                                  className={
                                    stock.change >= 0
                                      ? 'positive-change'
                                      : 'negative-change'
                                  }
                                >
                                  {stock.change >= 0 ? '+' : '-'}${Math.abs(stock.change).toFixed(2)}
                                  {' ('}
                                  {stock.percentChange >= 0 ? '+' : ''}
                                  {stock.percentChange.toFixed(2)}%
                                  {')'}
                                </p>
                              )}
                            </div>
                          )
                        ) : (
                          <p>Loading price...</p>
                        )}
                      </div>

                      <div className="watchlist-actions">
                        <button onClick={() => setSymbol(symbol)}>
                          Select
                        </button>

                        <button onClick={() => removeFromWatchlist(symbol)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p>Your watchlist is empty. Search for a stock and add it!</p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function App() {
  // Kept in memory only: closing or refreshing the page logs the user out.
  const [token, setToken] = useState(null);

  if (!token) {
    return <Login onLogin={setToken} />;
  }

  return <Dashboard token={token} onLogout={() => setToken(null)} />;
}

export default App;
