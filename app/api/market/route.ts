const assets = [
  { symbol: "SOL", name: "Solana", pair: "SOLUSD" },
  { symbol: "BTC", name: "Bitcoin", pair: "XBTUSD" },
  { symbol: "ETH", name: "Ethereum", pair: "ETHUSD" },
  { symbol: "XRP", name: "XRP", pair: "XRPUSD" },
  { symbol: "DOGE", name: "Dogecoin", pair: "XDGUSD" },
  { symbol: "ADA", name: "Cardano", pair: "ADAUSD" },
  { symbol: "LINK", name: "Chainlink", pair: "LINKUSD" },
  { symbol: "AVAX", name: "Avalanche", pair: "AVAXUSD" },
  { symbol: "BCH", name: "Bitcoin Cash", pair: "BCHUSD" },
  { symbol: "XLM", name: "Stellar", pair: "XLMUSD" },
];

export async function GET() {
  try {
    const prices = await Promise.all(
      assets.map(async (asset) => {
        const tickerUrl = `https://api.kraken.com/0/public/Ticker?pair=${asset.pair}`;
        const chartUrl = `https://api.kraken.com/0/public/OHLC?pair=${asset.pair}&interval=5`;
        const weeklyUrl = `https://api.kraken.com/0/public/OHLC?pair=${asset.pair}&interval=60`;
        const yearlyUrl = `https://api.kraken.com/0/public/OHLC?pair=${asset.pair}&interval=1440`;

        const [
          tickerResponse,
          chartResponse,
          weeklyResponse,
          yearlyResponse,
        ] = await Promise.all([
          fetch(tickerUrl, { cache: "no-store" }),
          fetch(chartUrl, { cache: "no-store" }),
          fetch(weeklyUrl, { cache: "no-store" }),
          fetch(yearlyUrl, { cache: "no-store" }),
        ]);

        const tickerData = await tickerResponse.json();
        const chartData = await chartResponse.json();
        const weeklyData = await weeklyResponse.json();
        const yearlyData = await yearlyResponse.json();

        if (
          !tickerResponse.ok ||
          !chartResponse.ok ||
          !weeklyResponse.ok ||
          !yearlyResponse.ok ||
          tickerData.error?.length ||
          chartData.error?.length ||
          weeklyData.error?.length ||
          yearlyData.error?.length
        ) {
          throw new Error("Marktgegevens ophalen mislukt");
        }

        const ticker = Object.values(tickerData.result)[0] as {
          c: string[];
          o: string;
        };

        const candles = Object.values(chartData.result).find(
          (value) => Array.isArray(value)
        ) as unknown[][];

        const weeklyCandles = Object.values(weeklyData.result).find(
          (value) => Array.isArray(value)
        ) as unknown[][];

        const yearlyCandles = Object.values(yearlyData.result).find(
          (value) => Array.isArray(value)
        ) as unknown[][];

        const price = Number(ticker.c[0]);
        const opening = Number(ticker.o);

        return {
          ...asset,
          price,
          changePercent: ((price - opening) / opening) * 100,
          chart: candles.slice(-288).map((candle) => Number(candle[4])),
          weeklyChart: weeklyCandles
            .slice(-168)
            .map((candle) => Number(candle[4])),
          yearlyChart: yearlyCandles
            .slice(-365)
            .map((candle) => Number(candle[4])),
        };
      })
    );

    return Response.json({
      assets: prices,
      source: "Kraken",
      updatedAt: new Date().toISOString(),
    });
  } catch {
    return Response.json(
      { error: "Marktgegevens tijdelijk niet beschikbaar" },
      { status: 502 }
    );
  }
}

