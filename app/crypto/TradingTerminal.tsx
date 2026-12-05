
"use client";

import { useEffect, useMemo, useState } from "react";

type Asset = {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  chart: number[];
  weeklyChart: number[];
  yearlyChart: number[];
};

const periods = ["1H", "4H", "24H", "7D", "1M", "1Y"] as const;

type Period = (typeof periods)[number];

export default function TradingTerminal() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState("SOL");
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("100");
  const [period, setPeriod] = useState<Period>("24H");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadMarket() {
      try {
        const response = await fetch("/api/market", {
          cache: "no-store",
        });

        if (!response.ok) throw new Error("Market unavailable");

        const data = await response.json();

        if (active) {
          setAssets(data.assets);
          setError("");
        }
      } catch {
        if (active) setError("Live marktgegevens tijdelijk niet beschikbaar.");
      }
    }

    loadMarket();
    const interval = setInterval(loadMarket, 30000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const asset = assets.find((item) => item.symbol === selected);

  const filteredAssets = useMemo(() => {
    const term = search.toLowerCase();

    return assets.filter(
      (item) =>
        item.symbol.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term)
    );
  }, [assets, search]);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: price < 1 ? 6 : 2,
    }).format(price);

  const dailyValues = asset?.chart ?? [];
  const yearlyValues = asset?.yearlyChart ?? [];

  const chartValues =
    period === "1H"
      ? dailyValues.slice(-12)
      : period === "4H"
        ? dailyValues.slice(-48)
        : period === "7D"
          ? asset?.weeklyChart ?? []
          : period === "1M"
            ? yearlyValues.slice(-30)
            : period === "1Y"
              ? yearlyValues
              : dailyValues;

  const highestPrice = chartValues.length
    ? Math.max(...chartValues)
    : 0;

  const lowestPrice = chartValues.length
    ? Math.min(...chartValues)
    : 0;

  const chartMin =
    chartValues.length && asset
      ? Math.min(Math.min(...chartValues), asset.price)
      : 0;

  const chartMax =
    chartValues.length && asset
      ? Math.max(Math.max(...chartValues), asset.price)
      : 1;

  const range = chartMax - chartMin || 1;

  const points = chartValues
    .map((value, index, values) => {
      const x = (index / Math.max(values.length - 1, 1)) * 100;
      const y = 95 - ((value - chartMin) / range) * 85;
      return `${x},${y}`;
    })
    .join(" ");

  const currentY = asset
    ? 95 - ((asset.price - chartMin) / range) * 85
    : 50;

  const estimatedValue =
    Number(amount) > 0 && asset ? Number(amount) / asset.price : 0;

  const timeLabels: Record<Period, string[]> = {
    "1H": ["1h ago", "45m", "30m", "15m", "Now"],
    "4H": ["4h ago", "3h", "2h", "1h", "Now"],
    "24H": ["24h ago", "18h", "12h", "6h", "Now"],
    "7D": ["7d ago", "5d", "3d", "1d", "Now"],
    "1M": ["30d ago", "21d", "14d", "7d", "Now"],
    "1Y": ["1y ago", "9m", "6m", "3m", "Now"],
  };

  const dataDescription: Record<Period, string> = {
    "1H": "5-minute market data · 1 hour",
    "4H": "5-minute market data · 4 hours",
    "24H": "5-minute market data · 24 hours",
    "7D": "Hourly market data · 7 days",
    "1M": "Daily market data · 30 days",
    "1Y": "Daily market data · 365 days",
  };

  return (
    <section className="trading-terminal">
      <div className="terminal-topbar">
        <div>
          <span className="terminal-kicker">SOLANA.PUMP EXCHANGE</span>
          <h2>Trading Terminal</h2>
        </div>

        <span className="terminal-live">
          <span /> LIVE MARKET
        </span>
      </div>

      <div className="terminal-layout">
        <aside className="terminal-panel terminal-markets">
          <div className="terminal-panel-heading">
            <h3>Markets</h3>
            <span>{assets.length} assets</span>
          </div>

          <input
            className="terminal-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search coin..."
            aria-label="Search coins"
          />

          <div className="terminal-market-list">
            {filteredAssets.map((item) => (
              <button
                type="button"
                key={item.symbol}
                className={`terminal-market-item ${
                  selected === item.symbol ? "active" : ""
                }`}
                onClick={() => setSelected(item.symbol)}
              >
                <span className="terminal-coin-icon">
                  {item.symbol.slice(0, 1)}
                </span>

                <span className="terminal-coin-name">
                  <strong>{item.symbol}</strong>
                  <small>{item.name}</small>
                </span>

                <span className="terminal-coin-price">
                  <strong>{formatPrice(item.price)}</strong>
                  <small className={item.changePercent >= 0 ? "up" : "down"}>
                    {item.changePercent > 0 ? "+" : ""}
                    {item.changePercent.toFixed(2)}%
                  </small>
                </span>
              </button>
            ))}

            {filteredAssets.length === 0 && (
              <p className="terminal-empty">No coins found.</p>
            )}
          </div>
        </aside>

        <div className="terminal-center">
          <section className="terminal-panel terminal-chart-panel">
            {asset ? (
              <>
                <div className="terminal-asset-heading">
                  <div>
                    <span className="terminal-chart-symbol">
                      {asset.symbol}/USD
                    </span>
                    <h3>{asset.name}</h3>
                  </div>

                  <div className="terminal-current-price">
                    <strong>{formatPrice(asset.price)}</strong>
                    <span className={asset.changePercent >= 0 ? "up" : "down"}>
                      {asset.changePercent > 0 ? "+" : ""}
                      {asset.changePercent.toFixed(2)}% today
                    </span>
                  </div>
                </div>

                <div className="terminal-chart-stats">
                  <div>
                    <span>{period} HIGH</span>
                    <strong>
                      {chartValues.length ? formatPrice(highestPrice) : "—"}
                    </strong>
                  </div>

                  <div>
                    <span>{period} LOW</span>
                    <strong>
                      {chartValues.length ? formatPrice(lowestPrice) : "—"}
                    </strong>
                  </div>

                  <div>
                    <span>LAST PRICE</span>
                    <strong>{formatPrice(asset.price)}</strong>
                  </div>
                </div>

                <div className="terminal-chart-toolbar">
                  <span>PRICE CHART</span>

                  <div>
                    {periods.map((item) => (
                      <button
                        type="button"
                        key={item}
                        className={period === item ? "selected" : ""}
                        onClick={() => setPeriod(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="terminal-chart">
                  {chartValues.length > 1 ? (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={`${asset.symbol} ${period} price chart`}
                    >
                      <defs>
                        <linearGradient
                          id="chartFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#B45CFF"
                            stopOpacity=".35"
                          />
                          <stop
                            offset="100%"
                            stopColor="#B45CFF"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>

                      <polyline
                        points={`0,100 ${points} 100,100`}
                        fill="url(#chartFill)"
                        stroke="none"
                      />

                      <line
                        x1="0"
                        y1={currentY}
                        x2="100"
                        y2={currentY}
                        stroke="#B45CFF"
                        strokeWidth=".7"
                        strokeDasharray="2 2"
                        vectorEffect="non-scaling-stroke"
                      />

                      <polyline
                        points={points}
                        fill="none"
                        stroke="#B45CFF"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />

                      <circle
                        cx="100"
                        cy={currentY}
                        r="1.5"
                        fill="#D7B2FF"
                      />
                    </svg>
                  ) : (
                    <p>Loading chart data...</p>
                  )}
                </div>

                <div className="terminal-time-axis">
                  {timeLabels[period].map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </div>

                <div className="terminal-chart-footer">
                  <span>Source: Kraken</span>
                  <span>{dataDescription[period]}</span>
                </div>

                <p className="terminal-period-note">
                  Selected display: {period}.
                </p>
              </>
            ) : (
              <p>{error || "Loading live market..."}</p>
            )}
          </section>

          <section className="terminal-panel terminal-info-panel">
            <div>
              <span>MARKET</span>
              <strong>{asset?.symbol ?? "—"}/USD</strong>
            </div>

            <div>
              <span>24H CHANGE</span>
              <strong
                className={(asset?.changePercent ?? 0) >= 0 ? "up" : "down"}
              >
                {asset ? `${asset.changePercent.toFixed(2)}%` : "—"}
              </strong>
            </div>

            <div>
              <span>DATA SOURCE</span>
              <strong>Kraken</strong>
            </div>
          </section>
        </div>

        <aside className="terminal-panel terminal-order-panel">
          <h3>Trade</h3>

          <div className="terminal-trade-tabs">
            <button
              type="button"
              className={side === "buy" ? "buy active" : "buy"}
              onClick={() => setSide("buy")}
            >
              Buy
            </button>

            <button
              type="button"
              className={side === "sell" ? "sell active" : "sell"}
              onClick={() => setSide("sell")}
            >
              Sell
            </button>
          </div>

          <div className="terminal-order-coin">
            <span>{asset?.symbol ?? selected}</span>
            <strong>{asset?.name ?? "Loading..."}</strong>
          </div>

          <label htmlFor="trade-amount">Amount (USD)</label>

          <input
            id="trade-amount"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="Enter amount"
          />

          <div className="terminal-estimate">
            <span>Estimated {side === "buy" ? "receive" : "value"}</span>
            <strong>
              {estimatedValue > 0
                ? `${estimatedValue.toFixed(6)} ${asset?.symbol ?? ""}`
                : "—"}
            </strong>
          </div>

          <button type="button" className={`terminal-trade-button ${side}`}>
            {side === "buy" ? "Buy" : "Sell"} {asset?.symbol ?? "coin"}
          </button>

          <p className="terminal-demo-notice">
            Preview only. Real trading is not connected yet. No order will be
            placed and no funds will be moved.
          </p>
        </aside>
      </div>

      {error && <p className="terminal-error">{error}</p>}
    </section>
  );
}
