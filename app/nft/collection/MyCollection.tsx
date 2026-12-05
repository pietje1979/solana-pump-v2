
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";

type WalletNft = {
  mint: string;
  name: string;
  symbol: string;
  uri: string;
  network: string;
  image?: string;
  description?: string;
};

type ApiNft = {
  mint: string;
  name: string;
  symbol: string;
  uri: string;
  network: string;
};

const ownedNfts = [
  {
    id: "1",
    name: "Genesis Robot",
    number: "#001",
    category: "Official",
    rarity: "Common",
    price: 0.15,
    art: "🤖",
    style: "robot",
    creator: "SOLANA.PUMP",
  },
  {
    id: "2",
    name: "Neon Samurai",
    number: "#002",
    category: "Gaming",
    rarity: "Epic",
    price: 1.8,
    art: "⚔️",
    style: "samurai",
    creator: "Pixel Forge",
  },
  {
    id: "3",
    name: "Cosmic Guardian",
    number: "#003",
    category: "Art",
    rarity: "Legendary",
    price: 3.0,
    art: "🛡️",
    style: "guardian",
    creator: "SOL Artist",
  },
  {
    id: "4",
    name: "Cyber Fox",
    number: "#004",
    category: "Avatars",
    rarity: "Rare",
    price: 0.55,
    art: "🦊",
    style: "fox",
    creator: "SOL Artist",
  },
];

const filters = ["All", "Official", "Art", "Gaming", "Avatars"];
const rarities = ["All", "Common", "Rare", "Epic", "Legendary", "Mythic"];

export default function MyCollection() {
  const { connected, publicKey } = useWallet();
  const walletAddress = publicKey?.toBase58() ?? null;

  const [walletNfts, setWalletNfts] = useState<WalletNft[]>([]);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [category, setCategory] = useState("All");
  const [rarity, setRarity] = useState("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!connected || !walletAddress) {
      setWalletNfts([]);
      setWalletError("");
      setWalletLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadWalletNfts() {
      setWalletLoading(true);
      setWalletError("");

      try {
        const response = await fetch(
          `/api/nft?wallet=${encodeURIComponent(walletAddress!)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("NFT's konden niet worden opgehaald.");
        }

        const result = (await response.json()) as {
          nfts?: ApiNft[];
        };

        const items = result.nfts ?? [];

        const withMetadata = await Promise.all(
          items.map(async (nft): Promise<WalletNft> => {
            try {
              const metadataResponse = await fetch(nft.uri, {
                signal: controller.signal,
              });

              if (!metadataResponse.ok) {
                return { ...nft };
              }

              const metadata = await metadataResponse.json();

              return {
                ...nft,
                name: metadata.name || nft.name,
                image: metadata.image || "",
                description: metadata.description || "",
              };
            } catch {
              return { ...nft };
            }
          })
        );

        if (!controller.signal.aborted) {
          setWalletNfts(withMetadata);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setWalletError(
            error instanceof Error
              ? error.message
              : "Er ging iets mis bij het ophalen van je NFT's."
          );
          setWalletNfts([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setWalletLoading(false);
        }
      }
    }

    loadWalletNfts();

    return () => controller.abort();
  }, [connected, walletAddress]);

  const filteredNfts = useMemo(() => {
    return ownedNfts.filter((nft) => {
      const matchesCategory =
        category === "All" || nft.category === category;
      const matchesRarity =
        rarity === "All" || nft.rarity === rarity;
      const matchesSearch =
        nft.name.toLowerCase().includes(search.toLowerCase()) ||
        nft.creator.toLowerCase().includes(search.toLowerCase());

      return matchesCategory && matchesRarity && matchesSearch;
    });
  }, [category, rarity, search]);

  const filteredWalletNfts = useMemo(() => {
    return walletNfts.filter((nft) => {
      const matchesSearch =
        nft.name.toLowerCase().includes(search.toLowerCase()) ||
        nft.symbol.toLowerCase().includes(search.toLowerCase()) ||
        nft.mint.toLowerCase().includes(search.toLowerCase());

      return matchesSearch;
    });
  }, [walletNfts, search]);

  const demoValue = ownedNfts.reduce(
    (total, nft) => total + nft.price,
    0
  );

  return (
    <main className="my-collection">
      <section className="collection-hero">
        <div>
          <span className="collection-eyebrow">NFT & COLLECTIBLES</span>
          <h1>My Collection</h1>
          <p>
            Your personal NFT collection. Bekijk je echte wallet-NFT's
            en je demo collectibles op één plek.
          </p>
        </div>

        <Link href="/nft/create" className="collection-create-button">
          + Create NFT
        </Link>
      </section>

      <section className="collection-stats">
        <article className="collection-stat">
          <span>Wallet NFTs</span>
          <strong>{walletNfts.length}</strong>
          <small>Found on Solana Devnet</small>
        </article>

        <article className="collection-stat">
          <span>Demo Collectibles</span>
          <strong>{ownedNfts.length}</strong>
          <small>Example items</small>
        </article>

        <article className="collection-stat">
          <span>Official Demo NFTs</span>
          <strong>
            {ownedNfts.filter((nft) => nft.category === "Official").length}
          </strong>
          <small>SOLANA.PUMP series</small>
        </article>

        <article className="collection-stat">
          <span>Demo Value</span>
          <strong>{demoValue.toFixed(2)} SOL</strong>
          <small>Not a real market valuation</small>
        </article>
      </section>

      <section className="collection-toolbar">
        <div>
          <h2>Your collectibles</h2>
          <p>Manage and explore your wallet NFTs and demo items.</p>
        </div>

        <input
          type="search"
          placeholder="Search NFTs..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search NFTs"
        />
      </section>

      <section className="collection-filters">
        <div className="collection-filter-row">
          {filters.map((filter) => (
            <button
              key={filter}
              className={category === filter ? "active" : ""}
              onClick={() => setCategory(filter)}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="collection-rarity-row">
          <span>Rarity:</span>
          {rarities.map((item) => (
            <button
              key={item}
              className={rarity === item ? "active" : ""}
              onClick={() => setRarity(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section className="my-nft-section">
        <div className="collection-toolbar">
          <div>
            <h2>Real Wallet NFTs</h2>
            <p>
              NFTs detected in your connected Phantom wallet on Devnet.
            </p>
          </div>
        </div>

        {!connected || !walletAddress ? (
          <div className="collection-empty">
            <span>👛</span>
            <h3>Connect your wallet</h3>
            <p>Connect Phantom to check your real NFT collection.</p>
          </div>
        ) : walletLoading ? (
          <div className="collection-empty">
            <span>⏳</span>
            <h3>Loading your NFTs...</h3>
            <p>Checking your wallet on Solana Devnet.</p>
          </div>
        ) : walletError ? (
          <div className="collection-empty">
            <span>⚠️</span>
            <h3>Could not load NFTs</h3>
            <p>{walletError}</p>
          </div>
        ) : filteredWalletNfts.length > 0 ? (
          <section className="my-nft-grid">
            {filteredWalletNfts.map((nft) => (
              <article className="my-nft-card" key={nft.mint}>
                <div className="my-nft-art">
                  {nft.image ? (
                    <img
                      src={nft.image}
                      alt={nft.name}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <span className="my-nft-emoji">🖼️</span>
                  )}
                </div>

                <div className="my-nft-info">
                  <span className="my-nft-category">REAL WALLET NFT</span>
                  <h3>{nft.name || "Unnamed NFT"}</h3>
                  <p>{nft.symbol || "Solana NFT"}</p>

                  {nft.description && <p>{nft.description}</p>}

                  <div className="my-nft-footer">
                    <div>
                      <small>Network</small>
                      <strong>Devnet</strong>
                    </div>
                    <a
                      href={`https://explorer.solana.com/address/${nft.mint}?cluster=devnet`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View on Explorer →
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <div className="collection-empty">
            <span>🖼️</span>
            <h3>No matching wallet NFTs found</h3>
            <p>
              {walletNfts.length === 0
                ? "No supported standard Metaplex NFTs were detected in this wallet on Devnet."
                : "Try another search."}
            </p>
          </div>
        )}

        {connected && walletAddress && (
          <p className="collection-wallet-address">
            Connected wallet: {walletAddress}
          </p>
        )}
      </section>

      <section className="my-nft-section">
        <div className="collection-toolbar">
          <div>
            <h2>Demo Collectibles</h2>
            <p>
              Example NFTs for the SOLANA.PUMP marketplace design.
              These are not real wallet assets.
            </p>
          </div>
        </div>

        <section className="my-nft-grid">
          {filteredNfts.length > 0 ? (
            filteredNfts.map((nft) => (
              <article className="my-nft-card" key={nft.id}>
                <div className={`my-nft-art ${nft.style}`}>
                  <span className="my-nft-number">{nft.number}</span>
                  <span className="my-nft-emoji">{nft.art}</span>
                  <span className={`my-nft-rarity ${nft.rarity.toLowerCase()}`}>
                    {nft.rarity}
                  </span>
                </div>

                <div className="my-nft-info">
                  <span className="my-nft-category">{nft.category} · DEMO</span>
                  <h3>{nft.name}</h3>
                  <p>Creator: {nft.creator}</p>

                  <div className="my-nft-footer">
                    <div>
                      <small>Demo value</small>
                      <strong>{nft.price.toFixed(2)} SOL</strong>
                    </div>
                    <Link href={`/nft/${nft.id}`}>View NFT →</Link>
                  </div>
                </div>
              </article>
            ))
          ) : (
            <div className="collection-empty">
              <span>🖼️</span>
              <h3>No demo NFTs found</h3>
              <p>Try another search or change your filters.</p>
            </div>
          )}
        </section>
      </section>

      <section className="collection-notice">
        <strong>Wallet and demo separation</strong>
        <p>
          Real wallet NFTs are read from Solana Devnet. Demo collectibles
          are examples only and do not represent actual ownership.
          Compressed NFTs and other unsupported NFT formats are not
          included in this first version.
        </p>
      </section>
    </main>
  );
}
