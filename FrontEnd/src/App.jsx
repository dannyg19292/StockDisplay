import './App.css';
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

function App() {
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
              ? 'rgb(22, 163, 74)'
              : 'rgb(220, 38, 38)',

            backgroundColor: isPositive
              ? 'rgba(22, 163, 74, 0.1)'
              : 'rgba(220, 38, 38, 0.1)',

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
        color: '#333333',
        padding: 20
      },

      tooltip: {
        backgroundColor: '#222222',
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
          color: '#666666'
        }
      },

      y: {
        beginAtZero: false,

        grid: {
          color: '#eeeeee'
        },

        ticks: {
          color: '#666666',

          callback: function (value) {
            return '$' + value;
          }
        }
      }
    }
  };

  useEffect(() => {
    async function loadWatchlist() {
      try {
        const response = await fetch('/api/watchlist');
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load watchlist.');
        }

        setWatchlist(data.symbols);
      } catch (error) {
        setWatchlistError(error.message);
      }
    }

    loadWatchlist();
  }, []);

  useEffect(() => {
    async function loadStockPrices() {
    if (watchlist.length === 0) {
      setWatchlistPrices({});
      return;
    }

    try {
      setIsWatchlistLoading(true);

      const results = [];

      for (const symbol of watchlist) {
        try {
          const response = await fetch(
            `/api/stock/${symbol}`
          );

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

          // Wait 1.2 seconds before requesting the next stock.
          if (symbol !== watchlist[watchlist.length - 1]) {
            await new Promise(resolve =>
              setTimeout(resolve, 1200)
            );
          }
      }

      setWatchlistPrices(Object.fromEntries(results));

    } finally {
        setIsWatchlistLoading(false);
    }
}

    loadStockPrices();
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
          'Content-Type': 'application/json'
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
        method: 'DELETE'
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
        <h1>StockDisplay</h1>
        <p>Stock Market Dashboard</p>
      </header>

      <main className="main-content">
        <section className="search-section">
          <h2>Search Stocks</h2>

          <input
            type="text"
            placeholder="Enter stock symbol (ex: AAPL)"
            value={symbol}
            onChange={(event) => setSymbol(event.target.value)}
          />

          <button onClick={searchStock} disabled={isLoading}>
            {isLoading ? 'Loading...' : 'Search'}
          </button>

          {isLoading && <p>Retrieving stock information...</p>}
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
                        Daily change: {change >= 0 ? '+' : '-'}$
                        {Math.abs(change).toFixed(2)}(
                        {change >= 0 ? '+' : ''}
                        {percentChange.toFixed(2)}%)
                      </p>
                    )}

                    <hr />

                    <p>
                      Opening Price: ${Number(latestStock['1. open']).toFixed(2)}
                    </p>

                    <p>
                      Daily High: ${Number(latestStock['2. high']).toFixed(2)}
                    </p>

                    <p>
                      Daily Low: ${Number(latestStock['3. low']).toFixed(2)}
                    </p>

                    <p>Closing Price: ${close.toFixed(2)}</p>

                    <p>
                      Volume: {Number(latestStock['5. volume']).toLocaleString()}
                    </p>

                    <button onClick={addToWatchlist}>
                      Add to Watchlist
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : (
            <p>Search for a stock to see its information.</p>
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
                          <div>
                            <h3>${stock.price.toFixed(2)}</h3>

                            {stock.percentChange !== null && (
                              <p
                                className={
                                  stock.change >= 0
                                    ? 'positive-change'
                                    : 'negative-change'
                                }
                              >
                                {stock.change >= 0 ? '+' : '-'}
                                ${Math.abs(stock.change).toFixed(2)}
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
      </main>
    </div>
  );
}

export default App;
