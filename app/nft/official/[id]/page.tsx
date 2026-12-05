import Link from "next/link";
import SiteHeader from "../../../components/SiteHeader";
import "./detail.css";

type Rarity = "Common" | "Rare" | "Epic" | "Legendary" | "Mythic";

type OfficialNft = {
  id: string;
  name: string;
  rarity: Rarity;
  number: string;
  edition: string;
  price: string;
  symbol: string;
  description: string;
  artwork: string;
};

const nfts: OfficialNft[] = [
  { id: "SP001", name: "Genesis Robot", rarity: "Common", number: "#001", edition: "1,000 editions", price: "0.15 SOL", symbol: "🤖", description: "The first guardian of the SOLANA.PUMP universe.", artwork: "common" },
  { id: "SP002", name: "Neon Explorer", rarity: "Common", number: "#002", edition: "1,000 editions", price: "0.20 SOL", symbol: "🚀", description: "An explorer representing discovery and new beginnings.", artwork: "common" },
  { id: "SP003", name: "Cyber Guardian", rarity: "Rare", number: "#003", edition: "500 editions", price: "0.45 SOL", symbol: "🛡️", description: "A guardian representing protection and trust.", artwork: "rare" },
  { id: "SP004", name: "Digital Panther", rarity: "Rare", number: "#004", edition: "500 editions", price: "0.55 SOL", symbol: "🐆", description: "A symbol of speed, precision and independence.", artwork: "rare" },
  { id: "SP005", name: "Quantum Warrior", rarity: "Epic", number: "#005", edition: "150 editions", price: "1.20 SOL", symbol: "⚔️", description: "A warrior from the digital frontier.", artwork: "epic" },
  { id: "SP006", name: "Cosmic Dragon", rarity: "Epic", number: "#006", edition: "150 editions", price: "1.50 SOL", symbol: "🐉", description: "A cosmic creature representing strength and ambition.", artwork: "epic" },
  { id: "SP007", name: "Golden Phoenix", rarity: "Legendary", number: "#007", edition: "50 editions", price: "3.00 SOL", symbol: "🔥", description: "A legendary symbol of renewal and resilience.", artwork: "legendary" },
  { id: "SP008", name: "Eternal Titan", rarity: "Legendary", number: "#008", edition: "50 editions", price: "3.50 SOL", symbol: "👑", description: "A powerful titan from the official collection.", artwork: "legendary" },
  { id: "SP009", name: "The Origin", rarity: "Mythic", number: "#009", edition: "1 of 1", price: "10.00 SOL", symbol: "💎", description: "A one-of-a-kind collectible representing the origin of the collection.", artwork: "mythic" },
  { id: "SP010", name: "Infinite Creator", rarity: "Mythic", number: "#010", edition: "1 of 1", price: "12.00 SOL", symbol: "🌌", description: "A unique tribute to creativity and the limitless digital universe.", artwork: "mythic" },
];

export default async function OfficialNftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const nft = nfts.find((item) => item.id === id.toUpperCase());

  if (!nft) {
    return (
      <>
        <SiteHeader />
        <main className="official-detail-page">
          <h1>NFT not found</h1>
          <Link href="/nft/official">Back to Official Collection</Link>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="official-detail-page">
        <Link href="/nft/official" className="official-detail-back">
          ← Back to Official Collection
        </Link>

        <section className="official-detail-layout">
          <div className={`official-detail-art art-${nft.artwork}`}>
            <span className="official-detail-number">{nft.number}</span>
            <span className="official-detail-symbol">{nft.symbol}</span>
            <span className="official-detail-brand">SOLANA.PUMP</span>
          </div>

          <div className="official-detail-info">
            <p className="official-detail-eyebrow">THE EXCLUSIVE SOLANA.PUMP COLLECTION</p>
            <span className={`official-detail-rarity rarity-${nft.rarity.toLowerCase()}`}>
              {nft.rarity}
            </span>

            <h1>{nft.name}</h1>
            <p className="official-detail-description">{nft.description}</p>

            <div className="official-detail-price">
              <small>DEMO PRICE</small>
              <strong>{nft.price}</strong>
              <span>Indicative concept price – not an active listing</span>
            </div>

            <div className="official-detail-properties">
              <h2>Collectible details</h2>
              <div><span>Collection</span><strong>Official SOLANA.PUMP</strong></div>
              <div><span>Collection ID</span><strong>{nft.id}</strong></div>
              <div><span>Collectible number</span><strong>{nft.number}</strong></div>
              <div><span>Rarity class</span><strong>{nft.rarity}</strong></div>
              <div><span>Planned edition</span><strong>{nft.edition}</strong></div>
              <div><span>Official origin</span><strong>Verified SOLANA.PUMP concept</strong></div>
              <div><span>Blockchain status</span><strong>Not minted yet</strong></div>
            </div>

            <button type="button" className="official-detail-buy" disabled>
              Buying available later
            </button>
          </div>
        </section>

        <p className="official-detail-disclaimer">
          This is a concept collectible. It has not been minted and is not
          currently available for purchase or resale. Edition sizes and demo
          prices are provisional.
        </p>
      </main>
    </>
  );
}
