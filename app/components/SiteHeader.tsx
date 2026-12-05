"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useWallet } from "@solana/wallet-adapter-react";

type Notification = {
  id: number;
  actor_wallet: string;
  notification_type: "like" | "comment";
  post_id: number;
  is_read: boolean;
  created_at: string;
  actor_profile?: {
    username: string | null;
    avatar_url: string | null;
    avatar_preset: string | null;
  } | null;
};

export default function SiteHeader() {
  const [mounted, setMounted] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const seenNotificationIdsRef = useRef<Set<number> | null>(null);

  const pathname = usePathname();
  const { connected, publicKey } = useWallet();
  const walletAddress = publicKey?.toBase58() ?? null;

  const page =
    pathname === "/"
      ? "launch"
      : pathname.startsWith("/coins")
        ? "meme"
        : pathname.startsWith("/community")
          ? "community"
          : pathname.startsWith("/wallet")
            ? "wallet"
            : pathname.startsWith("/crypto")
              ? "crypto"
              : "home";

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  useEffect(() => {
    setMounted(true);

    const savedPreference = localStorage.getItem(
      "solana-pump-notification-sound"
    );
    setSoundEnabled(savedPreference === "true");
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function prepareAudio() {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext();
      }

      if (audioContextRef.current.state !== "running") {
        await audioContextRef.current.resume();
      }

      return audioContextRef.current.state === "running";
    } catch {
      return false;
    }
  }

  function playNotificationSound() {
    try {
      const context = audioContextRef.current;
      if (!context || context.state !== "running") return;

      const now = context.currentTime;

      [880, 1175].forEach((frequency, index) => {
        const start = now + index * 0.16;
        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.60, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);

        oscillator.connect(gain);
        gain.connect(context.destination);

        oscillator.start(start);
        oscillator.stop(start + 0.14);
      });
    } catch (error) {
      console.error("Notificatiegeluid mislukt:", error);
    }
  }

  async function toggleNotificationSound() {
    if (soundEnabled) {
      localStorage.setItem("solana-pump-notification-sound", "false");
      setSoundEnabled(false);
      return;
    }

    const ready = await prepareAudio();

    if (!ready) {
      setNotificationStatus("Geluid kon niet worden ingeschakeld.");
      return;
    }

    localStorage.setItem("solana-pump-notification-sound", "true");
    setSoundEnabled(true);
    setNotificationStatus("");
  }

  useEffect(() => {
    if (!connected || !walletAddress) {
      setNotifications([]);
      setNotificationStatus("");
      seenNotificationIdsRef.current = null;
      return;
    }

    let active = true;
    seenNotificationIdsRef.current = null;

    async function loadNotifications() {
      try {
        const response = await fetch("/api/community/notifications", {
          cache: "no-store",
        });

        if (response.status === 401) {
          if (active) {
            setNotifications([]);
            setNotificationStatus(
              "Verifieer je wallet via een Community-actie om meldingen te bekijken."
            );
          }
          return;
        }

        if (!response.ok) {
          throw new Error("Meldingen ophalen mislukt.");
        }

        const data: Notification[] = await response.json();

        if (!active) return;

        const previousIds = seenNotificationIdsRef.current;

        if (previousIds !== null) {
          const hasNewNotification = data.some(
            (notification) =>
              !previousIds.has(notification.id) &&
              !notification.is_read
          );

          if (hasNewNotification && soundEnabled) {
            playNotificationSound();
          }
        }

        seenNotificationIdsRef.current = new Set(
          data.map((notification) => notification.id)
        );

        setNotifications(data);
        setNotificationStatus("");
      } catch {
        if (active) {
          setNotificationStatus("Meldingen konden niet worden geladen.");
        }
      }
    }

    loadNotifications();

    const interval = window.setInterval(loadNotifications, 20000);
    window.addEventListener("focus", loadNotifications);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", loadNotifications);
    };
  }, [connected, walletAddress, soundEnabled]);

  async function markAsRead(id: number) {
    setNotifications((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, is_read: true } : item
      )
    );

    try {
      await fetch("/api/community/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {
      setNotificationStatus("Melding kon niet als gelezen worden gemarkeerd.");
    }
  }

  async function markAllAsRead() {
    setNotifications((previous) =>
      previous.map((item) => ({ ...item, is_read: true }))
    );

    try {
      await fetch("/api/community/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
    } catch {
      setNotificationStatus("Meldingen konden niet worden bijgewerkt.");
    }
  }

  return (
    <header className="site-header" data-page={page}>
      <div className="site-header-inner">
        <button
          type="button"
          className="site-menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? "Menu sluiten" : "Menu openen"}
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>

        <Link href="/" className="site-logo">
          SOLANA<span>.PUMP</span>
        </Link>

        <div className="site-header-actions">
          {mounted && connected && (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  if (soundEnabled) void prepareAudio();
                }}
                aria-label="Meldingen"
                aria-expanded={notificationsOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#FFB000] bg-[#11151d] text-xl text-[#FFB000] hover:bg-[#252016]"
              >
                🔔
                {unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 max-w-[90vw] overflow-hidden rounded-xl border border-[#FFB000] bg-[#090b10] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#303744] p-3">
                    <strong className="text-[#FFB000]">Meldingen</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="text-xs text-gray-400 hover:text-white"
                      >
                        Alles gelezen
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-b border-[#303744] px-3 py-2">
                    <span className="text-xs text-gray-400">
                      Notificatiegeluid
                    </span>
                    <button
                      type="button"
                      onClick={toggleNotificationSound}
                      className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                        soundEnabled
                          ? "border-[#FFB000] text-[#FFB000]"
                          : "border-gray-600 text-gray-400"
                      }`}
                    >
                      {soundEnabled ? "Aan 🔊" : "Uit 🔇"}
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notificationStatus && (
                      <p className="p-4 text-sm text-gray-400">
                        {notificationStatus}
                      </p>
                    )}

                    {!notificationStatus && notifications.length === 0 && (
                      <p className="p-4 text-sm text-gray-400">
                        Je hebt nog geen meldingen.
                      </p>
                    )}

                    {notifications.map((notification) => {
                      const username =
                        notification.actor_profile?.username ||
                        `${notification.actor_wallet.slice(0, 4)}...${notification.actor_wallet.slice(-4)}`;

                      const message =
                        notification.notification_type === "like"
                          ? "vond je bericht leuk."
                          : "reageerde op je bericht.";

                      return (
                        <Link
                          key={notification.id}
                          href={`/community#post-${notification.post_id}`}
                          onClick={() => {
                            void markAsRead(notification.id);
                            setNotificationsOpen(false);
                          }}
                          className={`block border-b border-[#303744] p-3 text-sm hover:bg-[#171d27] ${
                            notification.is_read ? "opacity-60" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[#FFB000]">
                              {notification.notification_type === "like"
                                ? "♥"
                                : "💬"}
                            </span>
                            <span className="font-semibold text-white">
                              {username}
                            </span>
                          </div>
                          <p className="mt-1 text-gray-300">{message}</p>
                          <p className="mt-1 text-xs text-gray-500">
                            {new Date(
                              notification.created_at
                            ).toLocaleString("nl-NL")}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="site-wallet">
            {mounted ? <WalletMultiButton /> : null}
          </div>
        </div>
      </div>

      {menuOpen && (
        <div
          className="site-menu-backdrop"
          onClick={() => setMenuOpen(false)}
        >
          <aside
            className="site-menu-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="site-menu-heading">
              <span>NAVIGATIE</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Menu sluiten"
              >
                ×
              </button>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">PLATFORM</div>
              <Link
                href="/"
                className="site-menu-link"
                onClick={() => setMenuOpen(false)}
              >
                <span>🚀</span> Home / Launch
              </Link>
              <Link
                href="/crypto"
                className="site-menu-link"
                onClick={() => setMenuOpen(false)}
              >
                <span>📈</span> Crypto Trade
              </Link>
              <Link
                href="/coins"
                className="site-menu-link"
                onClick={() => setMenuOpen(false)}
              >
                <span>🪙</span> Meme Trade
              </Link>
              <Link
                href="/nft"
                className="site-menu-link"
                onClick={() => setMenuOpen(false)}
              >
                <span>🎨</span> NFT Market
              </Link>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">COMMUNITY</div>
              <Link
                href="/community"
                className="site-menu-link"
                onClick={() => setMenuOpen(false)}
              >
                <span>👥</span> Community
              </Link>
              {connected && walletAddress && (
                <Link
                  href={`/profile/${walletAddress}`}
                  className="site-menu-link"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>👤</span> Mijn profiel
                </Link>
              )}
              <div className="site-menu-link site-menu-link-disabled">
                <span>🏆</span> Leaderboard <small>BINNENKORT</small>
              </div>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">WALLET & FINANCIËN</div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>👛</span> Wallet <small>RECHTSBOVEN</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>💸</span> Verzenden <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>📥</span> Ontvangen <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>📊</span> Transactiegeschiedenis <small>BINNENKORT</small>
              </div>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">NFT & COLLECTIBLES</div>
              <a href="/nft/create" className="site-menu-link">
                <span>🖼️</span> NFT aanmaken
              </a>
              <a href="/nft/collection" className="site-menu-link">
                <span>🎭</span> Mijn collectie
              </a>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">BEHEER & INSTELLINGEN</div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>⚙️</span> Instellingen <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>🔐</span> Beveiliging <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>🛡️</span> Platformveiligheid <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>💰</span> Treasury <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>📈</span> Platformstatistieken <small>BINNENKORT</small>
              </div>
            </div>

            <div className="site-menu-section">
              <div className="site-menu-section-title">INFORMATIE</div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>📖</span> Over SOLANA.PUMP <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>📜</span> Gebruiksvoorwaarden <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>🔒</span> Privacybeleid <small>BINNENKORT</small>
              </div>
              <div className="site-menu-link site-menu-link-disabled">
                <span>❓</span> Help & ondersteuning <small>BINNENKORT</small>
              </div>
            </div>

            <div className="site-menu-footer">
              SOLANA<span>.PUMP</span>
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
