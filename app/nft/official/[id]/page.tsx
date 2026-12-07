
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
  image?: string;
  metadataUri?: string;
  mintAddress?: string;
  verified?: boolean;
  ipfsUploaded?: boolean;
};

const nfts: OfficialNft[] = [
  {
    id: "SP001",
    name: "Genesis Robot",
    rarity: "Common",
    number: "#001",
    edition: "1 unique NFT · Devnet",
    price: "",
    symbol: "🤖",
    description:
      "The first official SOLANA.PUMP Genesis collectible, minted and verified on Solana Devnet.",
    artwork: "common",
    image: "https://gateway.pinata.cloud/ipfs/bafybeicatyznihxyygrgetrrndxx73r57xsb5qxf2yuwniipwama3dhqs4",
    mintAddress: "HGx9Xg6cGZKcMFTJU4NgPy5jQ6GoVhwN6hNhRT5SMG9i",
    verified: true,
  },
  {
    id: "SP002",
    name: "Neon Explorer",
    rarity: "Common",
    number: "#002",
    edition: "Planned · 1,000 editions",
    price: "",
    symbol: "🚀",
    description:
      "Neon Explorer represents discovery, exploration and new beginnings. This official SOLANA.PUMP collectible combines a futuristic space explorer with the spirit of the Solana universe.",
    artwork: "common",
    image: "https://gateway.pinata.cloud/ipfs/bafybeigd2nnhjiogstiopqfagtoi3xvwygy7m5b2ii6i37tnakkiotsbyi",
    metadataUri: "https://gateway.pinata.cloud/ipfs/bafkreicjklllgfxontncjdl3dhj3eagnmjpxbh36qz2v3efyb5r2xrouqu",
    ipfsUploaded: true,
  },
  {
    id: "SP003",
    name: "Cyber Guardian",
    rarity: "Rare",
    number: "#003",
    edition: "Planned · 500 editions",
    price: "0.45 SOL",
    symbol: "🛡️",
    description:
      "Cyber Guardian represents protection, security and trust in the digital universe. A powerful guardian of the SOLANA.PUMP collection, inspired by our commitment to transparency and a safer community. Built on Trust. Powered by Transparency.",
    artwork: "rare",
  },
  {
    id: "SP004",
    name: "Digital Panther",
    rarity: "Rare",
    number: "#004",
    edition: "Planned · 500 editions",
    price: "0.55 SOL",
    symbol: "🐆",
    description:
      "Digital Panther represents speed, precision and independence. A rare collectible inspired by the strength and agility of the digital world.",
    artwork: "rare",
  },
  {
    id: "SP005",
    name: "Quantum Warrior",
    rarity: "Epic",
    number: "#005",
    edition: "Planned · 150 editions",
    price: "1.20 SOL",
    symbol: "⚔️",
    description:
      "Quantum Warrior stands for courage, determination and progress. An epic guardian from the digital frontier.",
    artwork: "epic",
  },
  {
    id: "SP006",
    name: "Cosmic Dragon",
    rarity: "Epic",
    number: "#006",
    edition: "Planned · 150 editions",
    price: "1.50 SOL",
    symbol: "🐉",
    description:
      "Cosmic Dragon represents strength, ambition and limitless possibilities across the Solana universe.",
    artwork: "epic",
  },
  {
    id: "SP007",
    name: "Golden Phoenix",
    rarity: "Legendary",
    number: "#007",
    edition: "Planned · 50 editions",
    price: "3.00 SOL",
    symbol: "🔥",
    description:
      "Golden Phoenix symbolizes renewal, resilience and the power to rise again. A legendary collectible in the official series.",
    artwork: "legendary",
  },
  {
    id: "SP008",
    name: "Eternal Titan",
    rarity: "Legendary",
    number: "#008",
    edition: "Planned · 50 editions",
    price: "3.50 SOL",
    symbol: "👑",
    description:
      "Eternal Titan represents strength, endurance and protection. A legendary presence in the SOLANA.PUMP universe.",
    artwork: "legendary",
  },
  {
    id: "SP009",
    name: "The Origin",
    rarity: "Mythic",
    number: "#009",
    edition: "Planned · 1 of 1",
    price: "10.00 SOL",
    symbol: "💎",
    description:
      "The Origin is a unique mythic collectible representing the beginning and foundation of the official SOLANA.PUMP collection.",
    artwork: "mythic",
  },
  {
    id: "SP010",
    name: "Infinite Creator",
    rarity: "Mythic",
    number: "#010",
    edition: "Planned · 1 of 1",
    price: "12.00 SOL",
    symbol: "🌌",
    description:
      "Infinite Creator celebrates imagination, innovation and the limitless possibilities of the digital universe.",
    artwork: "mythic",
  },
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

  const statusLabel = nft.verified
    ? "Verified · Devnet"
    : nft.ipfsUploaded
      ? "IPFS uploaded · Not minted"
      : "Planned · Not minted";

  const statusDescription = nft.verified
    ? "This unique NFT has been minted and its collection association verified on Solana Devnet."
    : nft.ipfsUploaded
      ? "Artwork and metadata are uploaded to IPFS. The NFT has not yet been minted on Solana."
      : "This collectible is part of the planned official collection. Artwork, metadata and minting are not yet completed.";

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

            {nft.image ? (
              <img
                src={nft.image}
                alt={nft.name}
                className="official-detail-real-image"
              />
            ) : (
              <span className="official-detail-symbol">{nft.symbol}</span>
            )}

            <span className="official-detail-brand">SOLANA.PUMP</span>

            {nft.verified && (
              <span className="official-nft-verified">
                ✓ ON-CHAIN VERIFIED
              </span>
            )}

            {!nft.verified && (
              <span className="official-nft-verified">
                {nft.ipfsUploaded ? "IPFS UPLOADED · NOT MINTED" : "PLANNED · NOT MINTED"}
              </span>
            )}
          </div>

          <div className="official-detail-info">
            <p className="official-detail-eyebrow">
              THE EXCLUSIVE SOLANA.PUMP COLLECTION
            </p>

            <span
              className={`official-detail-rarity rarity-${nft.rarity.toLowerCase()}`}
            >
              {nft.rarity}
            </span>

            <h1>{nft.name}</h1>
            <p className="official-detail-description">{nft.description}</p>

            <div className="official-detail-price">
              <small>COLLECTION STATUS</small>
              <strong>{statusLabel}</strong>
              <span>{statusDescription}</span>
            </div>

            <div className="official-detail-properties">
              <h2>Collectible details</h2>
              <div>
                <span>Collection</span>
                <strong>Official SOLANA.PUMP</strong>
              </div>
              <div>
                <span>Collection ID</span>
                <strong>{nft.id}</strong>
              </div>
              <div>
                <span>Collectible number</span>
                <strong>{nft.number}</strong>
              </div>
              <div>
                <span>Rarity class</span>
                <strong>{nft.rarity}</strong>
              </div>
              <div>
                <span>Planned edition</span>
                <strong>{nft.edition}</strong>
              </div>
              <div>
                <span>Official origin</span>
                <strong>SOLANA.PUMP Official Collection</strong>
              </div>
              <div>
                <span>Blockchain status</span>
                <strong>{nft.verified ? "Minted · Verified on Devnet" : "Not minted yet"}</strong>
              </div>

              {!nft.verified && nft.price && (
                <div>
                  <span>Indicative planned price</span>
                  <strong>{nft.price}</strong>
                </div>
              )}

              {nft.mintAddress && (
                <div>
                  <span>Mint address</span>
                  <strong>
                    <a
                      href={`https://explorer.solana.com/address/${nft.mintAddress}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on Solana Explorer ↗
                    </a>
                  </strong>
                </div>
              )}

              {nft.metadataUri && (
                <div>
                  <span>IPFS metadata</span>
                  <strong>
                    <a href={nft.metadataUri} target="_blank" rel="noreferrer">
                      View metadata ↗
                    </a>
                  </strong>
                </div>
              )}
            </div>

            <button type="button" className="official-detail-buy" disabled>
              {nft.verified
                ? "Marketplace available later"
                : "Minting available later"}
            </button>
          </div>
        </section>

        <p className="official-detail-disclaimer">
          {nft.verified
            ? "Genesis Robot #001 is an official 1/1 NFT minted and verified on Solana Devnet. It is a test NFT and has no real market value. Marketplace transactions are not yet available."
            : nft.ipfsUploaded
              ? "Neon Explorer #002 is an official collection concept. Its artwork and metadata are stored on IPFS, but the NFT has not yet been minted on Solana. It is not available for purchase or resale."
              : "This is a planned official collection collectible. It has not been minted and is not currently available for purchase or resale. Edition sizes and indicative prices are provisional and may change."}
        </p>
      </main>
    </>
  );
}
