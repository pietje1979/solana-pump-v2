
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
            : "crypto";

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  useEffect(() => {
    setMounted(true);

    const savedPreference = localStorage.getItem("solana-pump-notification-sound");
    setSoundEnabled(savedPreference === "true");
  }, []);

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
        <Link href="/" className="site-logo">
          SOLANA<span>.PUMP</span>
        </Link>

        <nav className="site-nav">
          <Link href="/" className="site-nav-link">Launch</Link>
          <Link href="/coins" className="site-nav-link">Meme Trade</Link>
          <Link href="/community" className="site-nav-link">Community</Link>
        </nav>

        <div className="flex items-center gap-3">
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
                              {notification.notification_type === "like" ? "♥" : "💬"}
                            </span>
                            <span className="font-semibold text-white">
                              {username}
                            </span>
                          </div>
                          <p className="mt-1 text-gray-300">{message}</p>
                          <p className="mt-1 text-xs text-gray-500">
                            {new Date(notification.created_at).toLocaleString("nl-NL")}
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
    </header>
  );
}
