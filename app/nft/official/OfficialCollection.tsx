
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Rarity = "Common" | "Rare" | "Epic" | "Legendary" | "Mythic";

type OfficialNft = {
  id: string;
  name: string;
  rarity: Rarity;
  number: string;
  edition: string;
  price: string;
  artwork: string;
  symbol: string;
  image?: string;
  metadataUri?: string;
  mintAddress?: string;
  verified?: boolean;
  ipfsUploaded?: boolean;
};

const rarities: Rarity[] = [
  "Common",
  "Rare",
  "Epic",
  "Legendary",
  "Mythic",
];

const nfts: OfficialNft[] = [
  {
    id: "SP001",
    name: "Genesis Robot",
    rarity: "Common",
    number: "#001",
    edition: "1 unique NFT · Devnet",
    price: "",
    artwork: "common",
    symbol: "🤖",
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
    artwork: "common",
    symbol: "🚀",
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
    artwork: "rare",
    symbol: "🛡️",
  },
  {
    id: "SP004",
    name: "Digital Panther",
    rarity: "Rare",
    number: "#004",
    edition: "Planned · 500 editions",
    price: "0.55 SOL",
    artwork: "rare",
    symbol: "🐆",
  },
  {
    id: "SP005",
    name: "Quantum Warrior",
    rarity: "Epic",
    number: "#005",
    edition: "Planned · 150 editions",
    price: "1.20 SOL",
    artwork: "epic",
    symbol: "⚔️",
  },
  {
    id: "SP006",
    name: "Cosmic Dragon",
    rarity: "Epic",
    number: "#006",
    edition: "Planned · 150 editions",
    price: "1.50 SOL",
    artwork: "epic",
    symbol: "🐉",
  },
  {
    id: "SP007",
    name: "Golden Phoenix",
    rarity: "Legendary",
    number: "#007",
    edition: "Planned · 50 editions",
    price: "3.00 SOL",
    artwork: "legendary",
    symbol: "🔥",
  },
  {
    id: "SP008",
    name: "Eternal Titan",
    rarity: "Legendary",
    number: "#008",
    edition: "Planned · 50 editions",
    price: "3.50 SOL",
    artwork: "legendary",
    symbol: "👑",
  },
  {
    id: "SP009",
    name: "The Origin",
    rarity: "Mythic",
    number: "#009",
    edition: "Planned · 1 of 1",
    price: "10.00 SOL",
    artwork: "mythic",
    symbol: "💎",
  },
  {
    id: "SP010",
    name: "Infinite Creator",
    rarity: "Mythic",
    number: "#010",
    edition: "Planned · 1 of 1",
    price: "12.00 SOL",
    artwork: "mythic",
    symbol: "🌌",
  },
];

export default function OfficialCollection() {
  const [activeRarity, setActiveRarity] = useState("All");

  const filteredNfts = useMemo(() => {
    if (activeRarity === "All") return nfts;
    return nfts.filter((nft) => nft.rarity === activeRarity);
  }, [activeRarity]);

  return (
    <main className="official-nft-page">
      <section className="official-nft-hero">
        <p className="official-nft-eyebrow">
          THE EXCLUSIVE SOLANA.PUMP COLLECTION
        </p>

        <h1>
          OFFICIAL <span>COLLECTIBLES</span>
        </h1>

        <p>
          Discover exclusive digital collectibles created by SOLANA.PUMP.
          Five rarity classes. Unique designs. One official collection.
        </p>

        <div className="official-nft-stats">
          <div>
            <strong>10</strong>
            <span>Official collectibles</span>
          </div>
          <div>
            <strong>05</strong>
            <span>Rarity classes</span>
          </div>
          <div>
            <strong>01</strong>
            <span>Official collection</span>
          </div>
        </div>
      </section>

      <section className="official-nft-intro">
        <div>
          <p className="official-nft-eyebrow">OUR COLLECTION</p>
          <h2>Discover the five classes</h2>
          <p>
            Every collectible has its own identity, collection number and
            planned edition size.
          </p>
        </div>
      </section>

      <section className="official-rarity-grid">
        {rarities.map((rarity, index) => (
          <button
            key={rarity}
            type="button"
            className={`official-rarity-card rarity-${rarity.toLowerCase()}`}
            onClick={() => setActiveRarity(rarity)}
          >
            <span>0{index + 1}</span>
            <strong>{rarity}</strong>
            <small>
              {rarity === "Common" && "The beginning"}
              {rarity === "Rare" && "Limited collectibles"}
              {rarity === "Epic" && "Exceptional designs"}
              {rarity === "Legendary" && "Highly exclusive"}
              {rarity === "Mythic" && "One of a kind"}
            </small>
          </button>
        ))}
      </section>

      <section className="official-nft-market">
        <div className="official-nft-market-heading">
          <div>
            <p className="official-nft-eyebrow">OFFICIAL SERIES</p>
            <h2>Explore collectibles</h2>
            <p>
              {filteredNfts.length} collectibles · 1 minted · 1 uploaded to IPFS
            </p>
          </div>

          <button
            type="button"
            className="official-show-all"
            onClick={() => setActiveRarity("All")}
          >
            Show all
          </button>
        </div>

        <div className="official-rarity-filters">
          <button
            type="button"
            className={activeRarity === "All" ? "active" : ""}
            onClick={() => setActiveRarity("All")}
          >
            All
          </button>

          {rarities.map((rarity) => (
            <button
              type="button"
              key={rarity}
              className={activeRarity === rarity ? "active" : ""}
              onClick={() => setActiveRarity(rarity)}
            >
              {rarity}
            </button>
          ))}
        </div>

        <div className="official-nft-grid">
          {filteredNfts.map((nft) => (
            <Link
              href={`/nft/official/${nft.id}`}
              className="official-nft-card"
              key={nft.id}
            >
              <div className={`official-nft-art art-${nft.artwork}`}>
                <span className="official-nft-number">{nft.number}</span>

                {nft.image ? (
                  <img
                    src={nft.image}
                    alt={nft.name}
                    className="official-nft-real-image"
                  />
                ) : (
                  <span className="official-nft-symbol">{nft.symbol}</span>
                )}

                <span className="official-nft-brand">SOLANA.PUMP</span>

                {nft.verified && (
                  <span className="official-nft-verified">
                    ✓ ON-CHAIN VERIFIED
                  </span>
                )}

                {!nft.verified && (
                  <span className="official-nft-verified">
                    {nft.ipfsUploaded
                      ? "IPFS UPLOADED · NOT MINTED"
                      : "PLANNED · NOT MINTED"}
                  </span>
                )}
              </div>

              <div className="official-nft-card-info">
                <div className="official-nft-card-top">
                  <span
                    className={`official-rarity-tag rarity-${nft.rarity.toLowerCase()}`}
                  >
                    {nft.rarity}
                  </span>
                  <span className="official-nft-id">{nft.id}</span>
                </div>

                <h3>{nft.name}</h3>
                <p>{nft.edition}</p>

                <div className="official-nft-card-bottom">
                  <div>
                    <small>COLLECTION STATUS</small>
                    <strong>
                      {nft.verified
                        ? "Verified · Devnet"
                        : nft.ipfsUploaded
                          ? "IPFS uploaded"
                          : "Planned · Not minted"}
                    </strong>
                  </div>
                  <span className="official-card-view">View details →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="official-nft-future">
        <span>✦</span>
        <div>
          <h2>Collect. Own. Trade.</h2>
          <p>
            Buying, selling and reselling will become available after
            the Solana NFT marketplace integration.
          </p>
        </div>
      </section>

      <p className="official-nft-disclaimer">
        Genesis Robot #001 is minted and verified on Solana Devnet.
        Neon Explorer #002 has artwork and metadata uploaded to IPFS but
        has not yet been minted. SP003 through SP010 are planned collectibles.
        Edition sizes and indicative prices are provisional. Marketplace
        transactions are not yet available.
      </p>
    </main>
  );
}

