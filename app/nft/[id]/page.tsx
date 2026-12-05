import Link from "next/link";
import SiteHeader from "../../components/SiteHeader";
import "./detail.css";

type Nft = {
  id: number;
  name: string;
  creator: string;
  category: string;
  price: number;
  symbol: string;
  style: string;
  description: string;
  collection: string;
  edition: string;
  properties: { trait: string; value: string }[];
};

const nfts: Nft[] = [
  {
    id: 1, name: "Cosmic Guardian", creator: "SOL Artist",
    category: "Art", price: 2.45, symbol: "👁️", style: "cosmic",
    description: "A mysterious guardian watching over the digital universe. A visual tribute to the endless possibilities of the cosmos.",
    collection: "Cosmic Visions", edition: "001 / 100",
    properties: [{ trait: "Type", value: "Digital Art" }, { trait: "Rarity", value: "Rare" }, { trait: "Theme", value: "Cosmic" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 2, name: "Neon Samurai", creator: "Pixel Forge",
    category: "Gaming", price: 1.8, symbol: "⚔️", style: "samurai",
    description: "A futuristic warrior inspired by the meeting of traditional samurai culture and neon cyberpunk worlds.",
    collection: "Cyber Legends", edition: "002 / 100",
    properties: [{ trait: "Type", value: "Gaming" }, { trait: "Rarity", value: "Epic" }, { trait: "Theme", value: "Cyberpunk" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 3, name: "Golden Ape", creator: "Digital Icons",
    category: "Collectibles", price: 3.2, symbol: "🐵", style: "gold",
    description: "A bold golden character created as a digital collectible for the SOLANA.PUMP demo marketplace.",
    collection: "Digital Icons", edition: "003 / 100",
    properties: [{ trait: "Type", value: "Collectible" }, { trait: "Rarity", value: "Legendary" }, { trait: "Theme", value: "Gold" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 4, name: "Cyber Fox", creator: "SOL Artist",
    category: "Avatars", price: 0.95, symbol: "🦊", style: "fox",
    description: "A sleek cyber fox avatar for a distinctive digital identity in the SOLANA.PUMP community.",
    collection: "Cyber Creatures", edition: "004 / 100",
    properties: [{ trait: "Type", value: "Avatar" }, { trait: "Rarity", value: "Rare" }, { trait: "Theme", value: "Cyber" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 5, name: "Moon Explorer", creator: "Orbit Studio",
    category: "Art", price: 1.25, symbol: "🚀", style: "moon",
    description: "An explorer heading into the unknown, celebrating curiosity and discovery beyond the stars.",
    collection: "Orbit Dreams", edition: "005 / 100",
    properties: [{ trait: "Type", value: "Digital Art" }, { trait: "Rarity", value: "Uncommon" }, { trait: "Theme", value: "Space" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 6, name: "Dragon Core", creator: "Pixel Forge",
    category: "Gaming", price: 4.1, symbol: "🐉", style: "dragon",
    description: "A powerful dragon collectible representing strength and adventure in a fantasy gaming universe.",
    collection: "Cyber Legends", edition: "006 / 100",
    properties: [{ trait: "Type", value: "Gaming" }, { trait: "Rarity", value: "Legendary" }, { trait: "Theme", value: "Fantasy" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 7, name: "Crystal Skull", creator: "Digital Icons",
    category: "Collectibles", price: 1.65, symbol: "💀", style: "crystal",
    description: "A mysterious crystal-inspired collectible with a striking digital identity.",
    collection: "Digital Icons", edition: "007 / 100",
    properties: [{ trait: "Type", value: "Collectible" }, { trait: "Rarity", value: "Rare" }, { trait: "Theme", value: "Crystal" }, { trait: "Edition", value: "Genesis" }]
  },
  {
    id: 8, name: "Neon Wolf", creator: "Orbit Studio",
    category: "Avatars", price: 1.1, symbol: "🐺", style: "wolf",
    description: "A neon wolf avatar designed for collectors who want a bold and recognizable online identity.",
    collection: "Cyber Creatures", edition: "008 / 100",
    properties: [{ trait: "Type", value: "Avatar" }, { trait: "Rarity", value: "Epic" }, { trait: "Theme", value: "Neon" }, { trait: "Edition", value: "Genesis" }]
  },
];

export default async function NftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const nft = nfts.find((item) => item.id === Number(id));

  if (!nft) {
    return (
      <>
        <SiteHeader />
        <main className="nft-detail-page">
          <div className="nft-detail-empty">
            <h1>NFT not found</h1>
            <p>This collectible does not exist in the demo marketplace.</p>
            <Link href="/nft" className="nft-detail-button">Back to NFT Market</Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="nft-detail-page">
        <Link href="/nft" className="nft-detail-back">← Back to NFT Market</Link>

        <section className="nft-detail-layout">
          <div className={`nft-detail-art nft-art-${nft.style}`}>
            <span className="nft-detail-number">#{String(nft.id).padStart(3, "0")}</span>
            <span className="nft-detail-symbol">{nft.symbol}</span>
            <span className="nft-detail-art-label">SOLANA.PUMP DIGITAL COLLECTIBLE</span>
          </div>

          <div className="nft-detail-info">
            <p className="nft-detail-eyebrow">{nft.category} · DEMO COLLECTIBLE</p>
            <h1>{nft.name}</h1>
            <p className="nft-detail-creator">Created by <strong>{nft.creator}</strong></p>
            <p className="nft-detail-description">{nft.description}</p>

            <div className="nft-detail-price">
              <span>DEMO MARKET PRICE</span>
              <strong>{nft.price.toFixed(2)} SOL</strong>
              <small>Example price · No transaction available</small>
            </div>

            <button className="nft-detail-disabled" type="button" disabled>
              Buying available later
            </button>

            <div className="nft-detail-meta">
              <div><span>Collection</span><strong>{nft.collection}</strong></div>
              <div><span>Edition</span><strong>{nft.edition}</strong></div>
              <div><span>Network</span><strong>Solana · Demo</strong></div>
              <div><span>Creator</span><strong>{nft.creator}</strong></div>
            </div>
          </div>
        </section>

        <section className="nft-detail-properties">
          <p className="nft-detail-eyebrow">COLLECTIBLE INFORMATION</p>
          <h2>Properties &amp; <span>Traits</span></h2>
          <div className="nft-detail-traits">
            {nft.properties.map((property) => (
              <div className="nft-detail-trait" key={property.trait}>
                <span>{property.trait}</span>
                <strong>{property.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <p className="nft-detail-disclaimer">
          This is a demonstration NFT. Ownership, blockchain verification and marketplace transactions are not active yet.
        </p>
      </main>
    </>
  );
}
