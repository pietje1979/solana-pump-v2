import SiteHeader from "../components/SiteHeader";
import TradingTerminal from "./TradingTerminal";
import "./crypto.css";

export default function CryptoPage() {
  return (
    <>
      <SiteHeader />

      <main className="crypto-page">
        <section className="crypto-hero">
          <p className="crypto-eyebrow">SOLANA.PUMP EXCHANGE</p>
          <h1>
            CRYPTO <span>TRADE</span>
          </h1>
          <p>
            Explore the crypto market, follow live prices and trade digital
            assets.
          </p>
        </section>

        <TradingTerminal />
      </main>
    </>
  );
}
