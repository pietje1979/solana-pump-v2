
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Coin = {
  id: number;
  mint_address: string;
  name: string;
  ticker: string;
  description: string | null;
  image_url: string | null;
  status: string;
  created_at: string;
};

type LiquidityCheck = {
  status: "NO_POOL" | "POOL_FOUND";
  poolCount?: number;
  lockRecordsFound?: number;
};

function formatSupply(raw: string, decimals: number): string {
  const amount = BigInt(raw);
  const divisor = 10n ** BigInt(decimals);
  const whole = amount / divisor;
  const fraction = (amount % divisor)
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");

  const formattedWhole = new Intl.NumberFormat("nl-NL", {
    maximumFractionDigits: 0,
  }).format(whole);

  return fraction ? `${formattedWhole},${fraction}` : formattedWhole;
}

export default function CoinMarket({ coins }: { coins: Coin[] }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [now, setNow] = useState(0);
  const [supplies, setSupplies] = useState<Record<string, string>>({});
  const [securityChecks, setSecurityChecks] = useState<
    Record<string, { mintRevoked: boolean; freezeRevoked: boolean } | null>
  >({});
  const [liquidityChecks, setLiquidityChecks] = useState<
    Record<string, LiquidityCheck | null>
  >({});

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  function coinAge(createdAt: string) {
    if (!now) return "Leeftijd berekenen...";

    const minutes = Math.max(
      0,
      Math.floor((now - new Date(createdAt).getTime()) / 60000)
    );

    if (minutes < 1) return "Zojuist aangemaakt";
    if (minutes < 60) return `${minutes} minuten oud`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} uur oud`;

    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} dagen oud`;

    const months = Math.floor(days / 30);
    if (months < 12) return `${months} maanden oud`;

    return `${Math.floor(days / 365)} jaar oud`;
  }

  useEffect(() => {
    let cancelled = false;

    async function loadSupplies() {
      const results = await Promise.all(
        coins.map(async (coin) => {
          try {
            const response = await fetch(
              `/api/token-supply?mint=${encodeURIComponent(coin.mint_address)}`
            );

            if (!response.ok) {
              return [coin.mint_address, "Niet beschikbaar"] as const;
            }

            const data = await response.json();

            return [
              coin.mint_address,
              formatSupply(data.supply, data.decimals),
            ] as const;
          } catch {
            return [coin.mint_address, "Niet beschikbaar"] as const;
          }
        })
      );

      if (!cancelled) {
        setSupplies(Object.fromEntries(results));
      }
    }

    loadSupplies();

    return () => {
      cancelled = true;
    };
  }, [coins]);

  useEffect(() => {
    let cancelled = false;

    async function loadSecurityChecks() {
      const results = await Promise.all(
        coins.map(async (coin) => {
          try {
            const response = await fetch(
              `/api/token-security-check?mint=${encodeURIComponent(coin.mint_address)}`
            );

            const data = await response.json();

            if (!response.ok || !data.success || !data.security) {
              return [coin.mint_address, null] as const;
            }

            return [
              coin.mint_address,
              {
                mintRevoked: data.security.mintAuthorityRevoked === true,
                freezeRevoked: data.security.freezeAuthorityRevoked === true,
              },
            ] as const;
          } catch {
            return [coin.mint_address, null] as const;
          }
        })
      );

      if (!cancelled) {
        setSecurityChecks(Object.fromEntries(results));
      }
    }

    loadSecurityChecks();

    return () => {
      cancelled = true;
    };
  }, [coins]);

  useEffect(() => {
    let cancelled = false;

    async function loadLiquidityChecks() {
      const results = await Promise.all(
        coins.map(async (coin) => {
          try {
            const response = await fetch(
              `/api/raydium-liquidity-check?mint=${encodeURIComponent(coin.mint_address)}`
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
              return [coin.mint_address, null] as const;
            }

            if (data.status === "NO_POOL") {
              return [
                coin.mint_address,
                { status: "NO_POOL" as const },
              ] as const;
            }

            if (data.poolFound === true) {
              const pools = Array.isArray(data.pools) ? data.pools : [];

              return [
                coin.mint_address,
                {
                  status: "POOL_FOUND" as const,
                  poolCount: pools.length,
                  lockRecordsFound: pools.filter(
                    (pool: { lockRecordFound?: boolean }) =>
                      pool.lockRecordFound === true
                  ).length,
                },
              ] as const;
            }

            return [coin.mint_address, null] as const;
          } catch {
            return [coin.mint_address, null] as const;
          }
        })
      );

      if (!cancelled) {
        setLiquidityChecks(Object.fromEntries(results));
      }
    }

    loadLiquidityChecks();

    return () => {
      cancelled = true;
    };
  }, [coins]);

  const filteredCoins = useMemo(() => {
    const term = search.trim().toLowerCase();

    const result = coins.filter((coin) =>
      `${coin.name} ${coin.ticker} ${coin.description || ""}`
        .toLowerCase()
        .includes(term)
    );

    return result.sort((a, b) => {
      if (sort === "name") {
        return a.name.localeCompare(b.name);
      }

      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    });
  }, [coins, search, sort]);

  return (
    <main className="coin-market min-h-screen px-5 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/"
          className="text-sm font-semibold text-[#FF3CAC] transition hover:underline"
        >
          ← Terug naar SOLANA.PUMP
        </Link>

        <section className="market-hero mb-10 mt-8">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.25em] text-[#FF3CAC]">
            Community tokens
          </p>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-5xl">
            Ontdek de markt
            <span className="text-[#FF3CAC]">.</span>
          </h1>

          <p className="mt-4 max-w-2xl text-base leading-7 text-gray-400">
            Ontdek nieuwe projecten, bekijk hun verhaal en vind de volgende
            community om te volgen.
          </p>

          <div className="mt-6 inline-flex rounded-full border border-[#FF3CAC]/30 bg-[#FF3CAC]/10 px-4 py-2 text-xs font-bold tracking-wider text-[#FF3CAC]">
            SOLANA DEVNET · TESTNET
          </div>
        </section>

        <section className="market-panel mb-8 p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
            <div>
              <label
                htmlFor="coin-search"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Zoek een coin
              </label>

              <input
                id="coin-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Zoek op naam, ticker of beschrijving..."
                className="market-input w-full rounded-xl px-4 py-3 text-white placeholder:text-gray-600"
              />
            </div>

            <div>
              <label
                htmlFor="coin-sort"
                className="mb-2 block text-sm font-semibold text-gray-300"
              >
                Sorteren op
              </label>

              <select
                id="coin-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="market-input w-full rounded-xl px-4 py-3 text-white"
              >
                <option value="newest">Nieuwste eerst</option>
                <option value="name">Naam A tot Z</option>
              </select>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
            <p className="text-sm text-gray-400">
              <span className="font-bold text-[#FF3CAC]">
                {filteredCoins.length}
              </span>{" "}
              {filteredCoins.length === 1 ? "coin gevonden" : "coins gevonden"}
            </p>

            <span className="text-xs font-semibold uppercase tracking-wider text-gray-600">
              Meme Trade
            </span>
          </div>
        </section>

        {filteredCoins.length === 0 ? (
          <div className="market-panel p-10 text-center">
            <div className="mb-4 text-4xl">🔎</div>

            <h2 className="text-xl font-bold text-white">
              {coins.length === 0
                ? "Nog geen coins gevonden"
                : "Geen resultaten gevonden"}
            </h2>

            <p className="mt-3 text-gray-400">
              {coins.length === 0
                ? "Zodra coins succesvol worden geregistreerd, verschijnen ze hier."
                : "Probeer een andere zoekterm."}
            </p>

            {coins.length === 0 && (
              <Link
                href="/"
                className="market-button mt-6 inline-block px-6 py-3"
              >
                Naar coin launch
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCoins.map((coin) => {
              const security = securityChecks[coin.mint_address];
              const liquidity = liquidityChecks[coin.mint_address];

              return (
                <article
                  key={coin.id}
                  className="coin-card group flex flex-col overflow-hidden p-5"
                >
                  <div className="mb-5 flex items-center gap-4">
                    {coin.image_url ? (
                      <img
                        src={coin.image_url}
                        alt={`${coin.name} logo`}
                        className="h-16 w-16 rounded-2xl border border-white/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FF3CAC]/20 bg-[#FF3CAC]/10 text-2xl font-black text-[#FF3CAC]">
                        {coin.ticker.slice(0, 1).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-black text-white">
                        {coin.name}
                      </h2>

                      <p className="mt-1 font-bold text-[#FF3CAC]">
                        ${coin.ticker}
                      </p>
                    </div>
                  </div>

                  <p className="mb-5 min-h-16 text-sm leading-6 text-gray-400">
                    {coin.description || "Geen beschrijving beschikbaar."}
                  </p>

                  <div className="mt-auto">
                    <div className="mb-4 flex items-center justify-between text-xs text-gray-500">
                      <span>Solana Devnet</span>
                      <span>{coinAge(coin.created_at)}</span>
                    </div>

                    <div className="status-panel mb-4">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Platformveiligheidsstatus
                      </p>

                      {coin.status === "approved" ? (
                        <span className="status-badge status-badge--success">
                          ✓ GOEDGEKEURD
                        </span>
                      ) : coin.status === "pending_safety" ? (
                        <span className="status-badge status-badge--warning">
                          ⚠ VEILIGHEIDSCONTROLE IN AFWACHTING
                        </span>
                      ) : (
                        <span className="status-badge status-badge--danger">
                          ⚠ NIET GOEDGEKEURD
                        </span>
                      )}
                    </div>

                    <div className="status-panel mb-4">
                      <p className="text-xs text-gray-400">
                        Totale voorraad
                      </p>

                      <p className="mt-2 text-lg font-black text-[#FF3CAC]">
                        {supplies[coin.mint_address] ?? "Ophalen..."}{" "}
                        <span className="text-sm">{coin.ticker}</span>
                      </p>
                    </div>

                    <div className="status-panel mb-4">
                      <p className="mb-4 text-sm font-bold text-[#FF3CAC]">
                        Tokenveiligheid
                      </p>

                      {security === undefined ? (
                        <span className="status-badge status-badge--warning">
                          ⚠ Veiligheidscontroles uitvoeren...
                        </span>
                      ) : security === null ? (
                        <span className="status-badge status-badge--warning">
                          ⚠ Controle niet beschikbaar
                        </span>
                      ) : (
                        <div className="space-y-3 text-xs">
                          <div className="status-row">
                            <span className="text-gray-400">
                              Mint Authority
                            </span>

                            {security.mintRevoked ? (
                              <span className="status-badge status-badge--success">
                                ✓ Ingetrokken
                              </span>
                            ) : (
                              <span className="status-badge status-badge--danger">
                                ⚠ Nog actief
                              </span>
                            )}
                          </div>

                          <div className="status-row">
                            <span className="text-gray-400">
                              Freeze Authority
                            </span>

                            {security.freezeRevoked ? (
                              <span className="status-badge status-badge--success">
                                ✓ Ingetrokken
                              </span>
                            ) : (
                              <span className="status-badge status-badge--danger">
                                ⚠ Nog actief
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="raydium-panel mb-4">
                      <p className="mb-4 text-sm font-bold text-[#FF3CAC]">
                        Raydium CPMM-liquiditeit
                      </p>

                      {liquidity === undefined ? (
                        <span className="status-badge status-badge--warning">
                          ⚠ Liquiditeit controleren...
                        </span>
                      ) : liquidity === null ? (
                        <span className="status-badge status-badge--warning">
                          ⚠ Controle niet beschikbaar
                        </span>
                      ) : liquidity.status === "NO_POOL" ? (
                        <div className="space-y-3">
                          <span className="status-badge status-badge--warning">
                            ⚠ Geen CPMM-pool gevonden
                          </span>

                          <span className="status-badge status-badge--warning">
                            ⚠ Liquiditeitslock niet aangetoond
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-sm text-gray-300">
                            CPMM-pools gevonden: {liquidity.poolCount}
                          </p>

                          {liquidity.lockRecordsFound &&
                          liquidity.lockRecordsFound > 0 ? (
                            <span className="status-badge status-badge--warning">
                              ⚠ Burn & Earn-record gevonden; permanente lock
                              niet bewezen
                            </span>
                          ) : (
                            <span className="status-badge status-badge--warning">
                              ⚠ Permanente liquiditeitslock niet aangetoond
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mb-4 break-all text-xs text-gray-500">
                      Mint: {coin.mint_address}
                    </p>

                    <Link
                      href={`/coin/${coin.mint_address}`}
                      className="market-button block px-5 py-3 text-center"
                    >
                      Bekijk coin →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
