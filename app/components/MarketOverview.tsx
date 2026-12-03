"use client";

import { useEffect, useState } from "react";

type Asset = {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  chart: number[];
};

function Sparkline({ values, positive }: { values: number[]; positive: boolean }) {
  if (!values || values.length < 2) {
    return <div className="market-sparkline" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return (
    <div className={`market-sparkline ${positive ? "trend-positive" : "trend-negative"}`}>
      {values.filter((_, index) => index % 12 === 0).map((value, index) => (
        <span
          key={index}
          style={{ height: `${8 + ((value - min) / range) * 28}px` }}
        />
      ))}
    </div>
  );
}

export default function MarketOverview() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  useEffect(() => {
    let active = true;

    async function loadMarket() {
      try {
        const response = await fetch("/api/market", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Market data unavailable");
        }

        const data = await response.json();

        if (active) {
          setAssets(data.assets);
          setUpdatedAt(data.updatedAt);
          setError("");
        }
      } catch {
        if (active) {
          setError("Market data temporarily unavailable");
        }
      }
    }

    loadMarket();
    const interval = setInterval(loadMarket, 30000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: price < 1 ? 6 : 2,
    }).format(price);

  const logos: Record<string, string> = {
    SOL: "≋",
    BTC: "₿",
    ETH: "◆",
    XRP: "X",
    DOGE: "Ð",
  };

  return (
    <section className="market-strip" aria-label="Crypto market">
      <div className="market-heading">
        <div>
          <p className="market-eyebrow">MARKET OVERVIEW</p>
          <h2>Explore the market</h2>
        </div>
        <span className="market-status">
          {error ? "CONNECTION ISSUE" : "LIVE MARKET"}
        </span>
      </div>

      {error && <p role="status">{error}</p>}

      <div className="market-grid">
        {assets.map((asset) => {
          const positive = asset.changePercent >= 0;

          return (
            <article className="market-card" key={asset.symbol}>
              <div className="market-asset-row">
                <span className={`market-logo logo-${asset.symbol.toLowerCase()}`}>
                  {logos[asset.symbol] || asset.symbol[0]}
                </span>
                <div className="market-asset">
                  <strong>{asset.symbol}</strong>
                  <span>{asset.name}</span>
                </div>
              </div>

              <p className="market-price">
                {formatPrice(asset.price)}
              </p>

              <p
                className={
                  asset.changePercent >= 0
                    ? "market-change positive"
                    : "market-change negative"
                }
              >
                {asset.changePercent > 0 ? "+" : ""}
                {asset.changePercent.toFixed(2)}% today
              </p>

              <Sparkline values={asset.chart || []} positive={positive} />
              <span className="market-chart-label">24H PRICE</span>
            </article>
          );
        })}
      </div>

      {updatedAt && (
        <p className="market-updated">
          Kraken · Updated {new Date(updatedAt).toLocaleTimeString("nl-NL")}
          · Refreshes every 30 seconds
        </p>
      )}
    </section>
  );
}
