"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import "./official-featured.css";

type Nft = {
  id: number;
  name: string;
  creator: string;
  category: string;
  price: number;
  symbol: string;
  style: string;
};

const nfts: Nft[] = [
  { id: 1, name: "Cosmic Guardian", creator: "SOL Artist", category: "Art", price: 2.45, symbol: "👁️", style: "cosmic" },
  { id: 2, name: "Neon Samurai", creator: "Pixel Forge", category: "Gaming", price: 1.8, symbol: "⚔️", style: "samurai" },
  { id: 3, name: "Golden Ape", creator: "Digital Icons", category: "Collectibles", price: 3.2, symbol: "🐵", style: "gold" },
  { id: 4, name: "Cyber Fox", creator: "SOL Artist", category: "Avatars", price: 0.95, symbol: "🦊", style: "fox" },
  { id: 5, name: "Moon Explorer", creator: "Orbit Studio", category: "Art", price: 1.25, symbol: "🚀", style: "moon" },
  { id: 6, name: "Dragon Core", creator: "Pixel Forge", category: "Gaming", price: 4.1, symbol: "🐉", style: "dragon" },
  { id: 7, name: "Crystal Skull", creator: "Digital Icons", category: "Collectibles", price: 1.65, symbol: "💀", style: "crystal" },
  { id: 8, name: "Neon Wolf", creator: "Orbit Studio", category: "Avatars", price: 1.1, symbol: "🐺", style: "wolf" },
];

const officialNfts = [
  { id: "SP001", name: "Genesis Robot", number: "#001", rarity: "Common", price: "0.15 SOL", edition: "1,000 editions", symbol: "🤖" },
  { id: "SP003", name: "Cyber Guardian", number: "#003", rarity: "Rare", price: "0.45 SOL", edition: "500 editions", symbol: "🛡️" },
  { id: "SP005", name: "Quantum Warrior", number: "#005", rarity: "Epic", price: "1.20 SOL", edition: "150 editions", symbol: "⚔️" },
  { id: "SP007", name: "Golden Phoenix", number: "#007", rarity: "Legendary", price: "3.00 SOL", edition: "50 editions", symbol: "🔥" },
];

const categories = ["All", "Art", "Gaming", "Collectibles", "Avatars"];

export default function NftMarketplace() {
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");

  const filteredNfts = useMemo(() => {
    const result = nfts.filter((nft) => {
      const matchesCategory = category === "All" || nft.category === category;
      const matchesSearch =
        nft.name.toLowerCase().includes(search.toLowerCase()) ||
        nft.creator.toLowerCase().includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });

    if (sort === "low") result.sort((a, b) => a.price - b.price);
    if (sort === "high") result.sort((a, b) => b.price - a.price);

    return result;
  }, [category, search, sort]);

  return (
    <main className="nft-page">
      <section className="nft-hero">
        <div className="nft-hero-content">
          <p className="nft-eyebrow">SOLANA.PUMP DIGITAL COLLECTIBLES</p>
          <h1>
            NFT <span>MARKET</span>
          </h1>
          <p className="nft-hero-description">
            Discover unique digital creations, explore collections and give
            your digital identity a personal touch.
          </p>
          <div className="nft-hero-actions">
            <a href="#nft-explore" className="nft-primary-button">
              Explore NFTs <span>↗</span>
            </a>
            <span className="nft-network-label">
              <span className="nft-status-dot" /> SOLANA NETWORK
            </span>
          </div>
        </div>

        <div className="nft-feature-art">
          <div className="nft-feature-glow" />
          <div className="nft-feature-orbit orbit-one" />
          <div className="nft-feature-orbit orbit-two" />
          <div className="nft-feature-symbol">👁️</div>
          <div className="nft-feature-caption">
            <span>FEATURED COLLECTION</span>
            <strong>Cosmic Guardian</strong>
            <small>Digital art · Demo item</small>
          </div>
          <div className="nft-feature-tag">01 / 08</div>
        </div>
      </section>

      <section className="nft-stats">
        <div>
          <span className="nft-stat-label">MARKETPLACE</span>
          <strong>Explore</strong>
          <small>Discover digital collectibles</small>
        </div>
        <div>
          <span className="nft-stat-label">CATEGORIES</span>
          <strong>04</strong>
          <small>Different collection types</small>
        </div>
        <div>
          <span className="nft-stat-label">NETWORK</span>
          <strong>Solana</strong>
          <small>Fast and low-cost blockchain</small>
        </div>
      </section>

      <section className="nft-official-featured">
        <div className="nft-official-featured-heading">
          <div>
            <p className="nft-eyebrow">EXCLUSIVE SOLANA.PUMP COLLECTION</p>
            <h2>Official <span>SOLANA.PUMP Collection</span></h2>
            <p>
              Our own official collectibles, with ten unique designs across
              five rarity classes.
            </p>
          </div>
          <Link
            href="/nft/official"
            className="nft-official-featured-link"
          >
            View full official collection ↗
          </Link>
        </div>

        <div className="nft-official-featured-grid">
          {officialNfts.map((nft) => (
            <Link
              href={`/nft/official/${nft.id}`}
              className="nft-official-card"
              key={nft.id}
            >
              <div className={`nft-official-card-art rarity-${nft.rarity.toLowerCase()}`}>
                <span className="nft-official-card-number">{nft.number}</span>
                <span className="nft-official-card-symbol">{nft.symbol}</span>
                <span className="nft-official-card-brand">SOLANA.PUMP</span>
              </div>

              <div className="nft-official-card-info">
                <div className="nft-official-card-top">
                  <span className={`nft-official-rarity rarity-${nft.rarity.toLowerCase()}`}>
                    {nft.rarity}
                  </span>
                  <span className="nft-official-card-id">{nft.id}</span>
                </div>

                <h3>{nft.name}</h3>
                <p>{nft.edition}</p>

                <div className="nft-official-card-bottom">
                  <strong>{nft.price}</strong>
                  <span>View details ↗</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="nft-explore" id="nft-explore">
        <div className="nft-section-heading">
          <div>
            <p className="nft-eyebrow">COMMUNITY MARKETPLACE</p>
            <h2>Community <span>Marketplace</span></h2>
            <p>
              Explore digital creations and collectibles made by community
              creators.
            </p>
          </div>
          <span className="nft-demo-label">COMMUNITY DEMO MARKETPLACE</span>
        </div>

        <div className="nft-toolbar">
          <div className="nft-search">
            <span>⌕</span>
            <input
              type="search"
              placeholder="Search NFTs or creators..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            className="nft-sort"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort NFTs"
          >
            <option value="featured">Featured</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
          </select>
        </div>

        <div className="nft-categories">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item === "All" ? "✦" : ""}
              {item}
            </button>
          ))}
        </div>

        <div className="nft-results-heading">
          <h3>Community collectibles</h3>
          <span>{filteredNfts.length} demo items</span>
        </div>

        {filteredNfts.length > 0 ? (
          <div className="nft-grid">
            {filteredNfts.map((nft) => (
              <Link
                href={`/nft/${nft.id}`}
                className="nft-card"
                key={nft.id}
                aria-label={`View details for ${nft.name}`}
              >
                <div className={`nft-card-art nft-art-${nft.style}`}>
                  <span className="nft-card-number">
                    #{String(nft.id).padStart(3, "0")}
                  </span>
                  <span className="nft-card-symbol">{nft.symbol}</span>
                  <span className="nft-card-category">{nft.category}</span>
                </div>

                <div className="nft-card-info">
                  <div className="nft-card-title">
                    <div>
                      <h4>{nft.name}</h4>
                      <p>by {nft.creator}</p>
                    </div>
                    <span className="nft-verified" title="Demo collection">✦</span>
                  </div>

                  <div className="nft-card-bottom">
                    <div>
                      <span>DEMO PRICE</span>
                      <strong>{nft.price.toFixed(2)} SOL</strong>
                    </div>
                    <span className="nft-demo-item">Preview ↗</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="nft-empty">
            <span>⌕</span>
            <strong>No NFTs found</strong>
            <p>Try another search or choose a different category.</p>
          </div>
        )}
      </section>

      <section className="nft-coming">
        <div className="nft-coming-icon">✧</div>
        <div>
          <p className="nft-eyebrow">CREATE YOUR OWN</p>
          <h2>Your collection. <span>Your identity.</span></h2>
          <p>
            Create your own digital collectibles and prepare your personal
            NFT collection for the SOLANA.PUMP marketplace.
          </p>
          <Link href="/nft/create" className="nft-primary-button">
            Create your NFT ↗
          </Link>
        </div>
        <span className="nft-coming-label">DEMO BUILDER</span>
      </section>

      <p className="nft-disclaimer">
        This is a visual marketplace preview. All displayed NFTs and prices are
        examples. Buying, selling and minting are not active.
      </p>
    </main>
  );
}
