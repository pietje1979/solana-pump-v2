"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  useEffect,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";

const AVATARS = [
  "lime-robot",
  "cyan-astronaut",
  "purple-alien",
  "pink-cat",
  "orange-bull",
  "blue-trader",
  "neon-wolf",
  "cyber-fox",
  "diamond-ape",
  "space-dog",
  "golden-dragon",
  "pixel-ninja",
  "neon-raven",
  "cyber-shark",
  "moon-bunny",
  "glitch-skull",
  "rocket-panda",
  "solar-phoenix",
];

type Coin = {
  id: number;
  mint_address: string;
  name: string;
  ticker: string;
  image_url: string | null;
  network: string;
  status: string;
  created_at: string;
};

type Post = {
  id: number;
  content: string;
  coin_id: number | null;
  coin_ticker: string | null;
  coin: Coin | null;
  wallet_address: string | null;
  username: string | null;
  avatar_url?: string | null;
  avatar_preset?: string | null;
  created_at: string;
  like_count: number;
  comment_count: number;
};

type Profile = {
  wallet_address: string;
  username: string;
  bio: string;
  avatar_url: string | null;
  avatar_preset: string | null;
  created_at: string;
};

type LikeData = {
  count: number;
  liked_by_me: boolean;
};

type Comment = {
  id: number;
  post_id: number;
  wallet_address: string;
  content: string;
  created_at: string;
  username: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
};

type SortMode = "newest" | "popular";

function Avatar({
  url,
  preset,
  size = 48,
}: {
  url?: string | null;
  preset?: string | null;
  size?: number;
}) {
  const src = url || (preset ? `/avatars/${preset}.svg` : null);

  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#FFB000]/40 bg-[#090b10]"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img
          src={src}
          alt="Trader avatar"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="text-xl text-[#FFB000]">?</span>
      )}
    </div>
  );
}

export default function CommunityFeed() {
  const { connected, publicKey, signMessage } = useWallet();

  const [posts, setPosts] = useState<Post[]>([]);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [coinsLoading, setCoinsLoading] = useState(true);
  const [coinsError, setCoinsError] = useState("");
  const [content, setContent] = useState("");
  const [selectedCoinId, setSelectedCoinId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");

  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPreset, setAvatarPreset] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const [likes, setLikes] = useState<Record<number, LikeData>>({});
  const [likeBusy, setLikeBusy] = useState<Record<number, boolean>>({});

  const [comments, setComments] = useState<Record<number, Comment[]>>({});
  const [commentsOpen, setCommentsOpen] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [commentBusy, setCommentBusy] = useState<Record<number, boolean>>({});
  const [commentMessages, setCommentMessages] = useState<Record<number, string>>({});

  async function loadCoins() {
    setCoinsLoading(true);
    setCoinsError("");

    try {
      const response = await fetch("/api/community/coins", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Coins ophalen mislukt.");
      }

      setCoins(Array.isArray(data.coins) ? data.coins : []);
    } catch (error) {
      setCoinsError(
        error instanceof Error
          ? error.message
          : "Coins ophalen mislukt."
      );
    } finally {
      setCoinsLoading(false);
    }
  }

  async function loadLikes(postList: Post[]) {
    const results = await Promise.all(
      postList.map(async (post) => {
        try {
          const response = await fetch(
            `/api/community/likes?post_id=${post.id}`,
            { cache: "no-store" }
          );

          if (!response.ok) return null;

          const data: LikeData = await response.json();

          return [post.id, data] as const;
        } catch {
          return null;
        }
      })
    );

    const nextLikes: Record<number, LikeData> = {};

    results.forEach((result) => {
      if (result) {
        nextLikes[result[0]] = result[1];
      }
    });

    setLikes(nextLikes);
  }

  async function loadPosts() {
    const response = await fetch("/api/community", {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Berichten ophalen is mislukt.");
    }

    const data: Post[] = await response.json();

    setPosts(data);
    await loadLikes(data);
  }

  async function loadComments(postId: number) {
    const response = await fetch(
      `/api/community/comments?post_id=${postId}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Reacties ophalen is mislukt.");
    }

    const data: Comment[] = await response.json();

    setComments((previous) => ({
      ...previous,
      [postId]: data,
    }));
  }

  useEffect(() => {
    loadPosts().catch(() =>
      setMessage("Verbinding met Community mislukt.")
    );

    loadCoins();
  }, []);

  useEffect(() => {
    if (!connected || !publicKey) {
      setUsername("");
      setBio("");
      setAvatarUrl(null);
      setAvatarPreset(null);
      return;
    }

    let active = true;

    fetch(
      `/api/profile?wallet_address=${encodeURIComponent(publicKey.toBase58())}`,
      { cache: "no-store" }
    )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Profiel ophalen mislukt.");
        }
        return response.json();
      })
      .then((profile: Profile | null) => {
        if (!active || !profile) return;

        setUsername(profile.username || "");
        setBio(profile.bio || "");
        setAvatarUrl(profile.avatar_url || null);
        setAvatarPreset(profile.avatar_preset || null);
      })
      .catch(() => {
        if (active) {
          setProfileMessage("Profiel kon niet worden geladen.");
        }
      });

    return () => {
      active = false;
    };
  }, [connected, publicKey]);

  async function verifyWallet(): Promise<string> {
    if (!connected || !publicKey) {
      throw new Error("Verbind eerst je Phantom- of Solflare-wallet.");
    }

    if (!signMessage) {
      throw new Error("Deze wallet ondersteunt geen berichtondertekening.");
    }

    const wallet = publicKey.toBase58();

    const challengeResponse = await fetch("/api/wallet/challenge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet_address: wallet }),
    });

    const challenge = await challengeResponse.json();

    if (!challengeResponse.ok) {
      throw new Error(
        challenge.error || "Verificatie aanvragen mislukt."
      );
    }

    const signed = await signMessage(
      new TextEncoder().encode(challenge.message)
    );

    const signature = btoa(
      Array.from(signed, (byte) =>
        String.fromCharCode(byte)
      ).join("")
    );

    const verifyResponse = await fetch("/api/wallet/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wallet_address: wallet,
        nonce: challenge.nonce,
        signature,
      }),
    });

    const result = await verifyResponse.json();

    if (!verifyResponse.ok) {
      throw new Error(
        result.error || "Wallet-verificatie mislukt."
      );
    }

    return result.wallet_address;
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (profileBusy) return;

    setProfileBusy(true);
    setProfileMessage("");

    try {
      await verifyWallet();

      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, bio }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Profiel opslaan mislukt.");
      }

      setUsername(data.username);
      setBio(data.bio);
      setProfileMessage("Profiel opgeslagen!");

      await loadPosts();
    } catch (error) {
      setProfileMessage(
        error instanceof Error
          ? error.message
          : "Profiel opslaan mislukt."
      );
    } finally {
      setProfileBusy(false);
    }
  }

  async function chooseAvatar(preset: string) {
    if (avatarBusy) return;

    setAvatarBusy(true);
    setProfileMessage("");

    try {
      await verifyWallet();

      const response = await fetch("/api/profile/avatar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Avatar kiezen mislukt.");
      }

      setAvatarPreset(data.avatar_preset);
      setAvatarUrl(null);
      setProfileMessage("Je avatar is opgeslagen!");

      await loadPosts();
    } catch (error) {
      setProfileMessage(
        error instanceof Error ? error.message : "Avatar kiezen mislukt."
      );
    } finally {
      setAvatarBusy(false);
    }
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file || avatarBusy) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProfileMessage("Gebruik een JPEG-, PNG- of WebP-afbeelding.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setProfileMessage("Je profielfoto mag maximaal 2 MB zijn.");
      event.target.value = "";
      return;
    }

    setAvatarBusy(true);
    setProfileMessage("");

    try {
      await verifyWallet();

      const formData = new FormData();
      formData.append("avatar", file);

      const response = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Profielfoto uploaden mislukt.");
      }

      setAvatarUrl(data.avatar_url);
      setAvatarPreset(null);
      setProfileMessage("Je profielfoto is opgeslagen!");

      await loadPosts();
    } catch (error) {
      setProfileMessage(
        error instanceof Error
          ? error.message
          : "Profielfoto uploaden mislukt."
      );
    } finally {
      setAvatarBusy(false);
      event.target.value = "";
    }
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!content.trim() || busy) return;

    setBusy(true);
    setMessage("");

    try {
      await verifyWallet();

      const response = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          coin_id: selectedCoinId || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Bericht plaatsen mislukt.");
      }

      setContent("");
      setSelectedCoinId("");
      setMessage("Bericht geplaatst!");
      await loadPosts();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Er ging iets mis."
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleLike(postId: number) {
    if (likeBusy[postId]) return;

    setLikeBusy((previous) => ({
      ...previous,
      [postId]: true,
    }));

    setMessage("");

    try {
      await verifyWallet();

      const current = likes[postId];
      const isLiked = current?.liked_by_me || false;

      const response = isLiked
        ? await fetch(`/api/community/likes?post_id=${postId}`, {
            method: "DELETE",
          })
        : await fetch("/api/community/likes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ post_id: postId }),
          });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Like opslaan mislukt.");
      }

      const updatedResponse = await fetch(
        `/api/community/likes?post_id=${postId}`,
        { cache: "no-store" }
      );

      if (updatedResponse.ok) {
        const updated: LikeData = await updatedResponse.json();

        setLikes((previous) => ({
          ...previous,
          [postId]: updated,
        }));
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Like opslaan mislukt."
      );
    } finally {
      setLikeBusy((previous) => ({
        ...previous,
        [postId]: false,
      }));
    }
  }

  async function toggleComments(postId: number) {
    const willOpen = !commentsOpen[postId];

    setCommentsOpen((previous) => ({
      ...previous,
      [postId]: willOpen,
    }));

    if (willOpen && !comments[postId]) {
      try {
        await loadComments(postId);
      } catch {
        setCommentMessages((previous) => ({
          ...previous,
          [postId]: "Reacties ophalen mislukt.",
        }));
      }
    }
  }

  async function submitComment(
    event: FormEvent<HTMLFormElement>,
    postId: number
  ) {
    event.preventDefault();

    const draft = commentDrafts[postId] || "";

    if (!draft.trim() || commentBusy[postId]) return;

    setCommentBusy((previous) => ({
      ...previous,
      [postId]: true,
    }));

    setCommentMessages((previous) => ({
      ...previous,
      [postId]: "",
    }));

    try {
      await verifyWallet();

      const response = await fetch("/api/community/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          post_id: postId,
          content: draft,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Reactie plaatsen mislukt.");
      }

      setCommentDrafts((previous) => ({
        ...previous,
        [postId]: "",
      }));

      await loadComments(postId);
      await loadPosts();

      setCommentMessages((previous) => ({
        ...previous,
        [postId]: "Reactie geplaatst!",
      }));
    } catch (error) {
      setCommentMessages((previous) => ({
        ...previous,
        [postId]:
          error instanceof Error
            ? error.message
            : "Reactie plaatsen mislukt.",
      }));
    } finally {
      setCommentBusy((previous) => ({
        ...previous,
        [postId]: false,
      }));
    }
  }

  const sortedPosts = [...posts].sort((a, b) => {
    if (sortMode === "newest") {
      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    }

    const aLikes = likes[a.id]?.count ?? a.like_count ?? 0;
    const bLikes = likes[b.id]?.count ?? b.like_count ?? 0;

    const aComments = a.comment_count ?? 0;
    const bComments = b.comment_count ?? 0;

    const aScore = aLikes + aComments * 2;
    const bScore = bLikes + bComments * 2;

    if (bScore !== aScore) {
      return bScore - aScore;
    }

    return (
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
    );
  });

  return (
    <section>
      <form
        onSubmit={saveProfile}
        className="mb-6 rounded-2xl border border-[#FFB000]/30 bg-[#11151d] p-5"
      >
        <h2 className="mb-4 text-xl font-bold text-[#FFB000]">
          Jouw traderprofiel
        </h2>

        {!connected ? (
          <p className="text-sm text-gray-400">
            Verbind eerst je Phantom- of Solflare-wallet.
          </p>
        ) : (
          <>
            <div className="mb-5 flex items-center gap-4">
              <Avatar url={avatarUrl} preset={avatarPreset} size={76} />
              <div>
                <p className="font-semibold text-white">Jouw profielfoto</p>
                <p className="text-xs text-gray-400">
                  Kies een gratis avatar of upload je eigen foto.
                </p>
              </div>
            </div>

            <h3 className="mb-3 font-semibold text-white">
              Kies een gratis standaardavatar
            </h3>

            <div className="mb-5 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {AVATARS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => chooseAvatar(preset)}
                  className={`rounded-xl border p-2 transition ${
                    avatarPreset === preset && !avatarUrl
                      ? "border-[#FFB000] bg-[#FFB000]/10"
                      : "border-[#303744] bg-[#090b10] hover:border-[#FFB000]"
                  } disabled:opacity-50`}
                >
                  <Avatar preset={preset} size={64} />
                  <span className="mt-2 block text-center text-[10px] text-gray-300">
                    {preset.replaceAll("-", " ")}
                  </span>
                </button>
              ))}
            </div>

            <label className="mb-2 block text-sm font-semibold text-white">
              Of upload je eigen profielfoto
            </label>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={uploadAvatar}
              disabled={avatarBusy}
              className="mb-5 block w-full text-sm text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#FFB000] file:px-4 file:py-2 file:font-bold file:text-[#090b10] disabled:opacity-50"
            />

            <p className="mb-4 text-xs text-gray-500">
              JPEG, PNG of WebP. Maximaal 2 MB.
            </p>

            <label className="mb-2 block text-sm text-gray-300">
              Gebruikersnaam
            </label>

            <input
              required
              minLength={3}
              maxLength={20}
              pattern="[A-Za-z0-9_]{3,20}"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Bijv. SolanaTrader"
              className="mb-4 w-full rounded-xl border border-[#303744] bg-[#090b10] p-3 text-white outline-none focus:border-[#FFB000]"
            />

            <label className="mb-2 block text-sm text-gray-300">
              Biografie
            </label>

            <textarea
              maxLength={160}
              rows={3}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Vertel iets over jezelf..."
              className="w-full resize-none rounded-xl border border-[#303744] bg-[#090b10] p-3 text-white outline-none focus:border-[#FFB000]"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-gray-500">
                {bio.length}/160 tekens
              </span>

              <button
                disabled={profileBusy || !username.trim()}
                className="rounded-xl bg-[#FFB000] px-6 py-3 font-bold text-[#090b10] disabled:opacity-50"
              >
                {profileBusy ? "Bezig..." : "Profiel opslaan"}
              </button>
            </div>
          </>
        )}

        <p className="mt-3 text-sm text-[#FFB000]">
          {avatarBusy ? "Avatar wordt opgeslagen..." : profileMessage}
        </p>
      </form>

      <form
        onSubmit={submitPost}
        className="mb-6 rounded-2xl border border-[#FFB000]/30 bg-[#11151d] p-5"
      >
        <h2 className="mb-4 text-xl font-bold text-[#FFB000]">
          Deel iets met de community
        </h2>

        <textarea
          required
          maxLength={500}
          rows={4}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Waar ben je mee bezig? Deel je idee of ontdekking..."
          className="w-full resize-none rounded-xl border border-[#303744] bg-[#090b10] p-4 text-white outline-none focus:border-[#FFB000]"
        />

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <select
            value={selectedCoinId}
            onChange={(event) => setSelectedCoinId(event.target.value)}
            disabled={coinsLoading || coinsError !== ""}
            className="min-w-0 flex-1 rounded-xl border border-[#303744] bg-[#090b10] p-3 text-white outline-none focus:border-[#FFB000] disabled:opacity-50"
          >
            <option value="">Geen coin koppelen (optioneel)</option>
            {coins.map((coin) => (
              <option key={coin.id} value={String(coin.id)}>
                {coin.name} (${coin.ticker})
              </option>
            ))}
          </select>

          <button
            disabled={busy || !content.trim() || !connected}
            className="rounded-xl bg-[#FFB000] px-6 py-3 font-bold text-[#090b10] disabled:opacity-50"
          >
            {busy ? "Bezig..." : "Bericht plaatsen"}
          </button>
        </div>

        {coinsLoading && (
          <p className="mt-2 text-xs text-gray-500">
            Coins laden...
          </p>
        )}

        {coinsError && (
          <p className="mt-2 text-sm text-red-400">
            {coinsError}
            {" "}
            <button
              type="button"
              onClick={loadCoins}
              className="underline"
            >
              Opnieuw proberen
            </button>
          </p>
        )}

        {!coinsLoading && !coinsError && coins.length === 0 && (
          <p className="mt-2 text-xs text-gray-500">
            Er zijn nog geen geregistreerde Devnet-coins beschikbaar.
          </p>
        )}

        <p className="mt-3 text-sm text-[#FFB000]">{message}</p>
        <p className="mt-1 text-xs text-gray-500">
          {content.length}/500 tekens
        </p>
      </form>

      <div className="mb-5">
        <h2 className="mb-4 text-2xl font-black text-[#FFB000]">
          Community feed
        </h2>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setSortMode("newest")}
            className={`rounded-xl border px-5 py-3 text-sm font-bold transition ${
              sortMode === "newest"
                ? "border-[#FFB000] bg-[#FFB000] text-[#090b10]"
                : "border-[#303744] bg-[#11151d] text-gray-300 hover:border-[#FFB000] hover:text-[#FFB000]"
            }`}
          >
            Nieuwste
          </button>

          <button
            type="button"
            onClick={() => setSortMode("popular")}
            className={`rounded-xl border px-5 py-3 text-sm font-bold transition ${
              sortMode === "popular"
                ? "border-[#FFB000] bg-[#FFB000] text-[#090b10]"
                : "border-[#303744] bg-[#11151d] text-gray-300 hover:border-[#FFB000] hover:text-[#FFB000]"
            }`}
          >
            Populair
          </button>
        </div>

        <p className="mt-2 text-xs text-gray-500">
          {sortMode === "newest"
            ? "Nieuwste berichten staan bovenaan."
            : "Gerangschikt op likes en reacties. Reacties tellen dubbel mee."}
        </p>
      </div>

      <div className="space-y-5">
        {sortedPosts.map((post) => {
          const likeData = likes[post.id] || {
            count: post.like_count ?? 0,
            liked_by_me: false,
          };

          const postComments = comments[post.id] || [];
          const draft = commentDrafts[post.id] || "";

          return (
            <article
              key={post.id}
              id={`post-${post.id}`}
              className="rounded-2xl border border-[#303744] bg-[#11151d] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    url={post.avatar_url}
                    preset={post.avatar_preset}
                    size={48}
                  />

                  <div className="flex min-w-0 flex-col gap-1">
                    <strong className="text-[#FFB000]">
                      Community
                    </strong>

                    {post.wallet_address && (
                      <Link
                        href={`/profile/${encodeURIComponent(post.wallet_address)}`}
                        className="truncate text-sm font-semibold text-[#FFB000] hover:underline"
                      >
                        {post.username ||
                          `Trader ${post.wallet_address.slice(0, 4)}...${post.wallet_address.slice(-4)}`}
                      </Link>
                    )}
                  </div>
                </div>

                <span className="shrink-0 text-xs text-gray-500">
                  {new Date(post.created_at).toLocaleString("nl-NL")}
                </span>
              </div>

              {post.coin && (
                <Link
                  href={`/coin/${encodeURIComponent(post.coin.mint_address)}`}
                  className="mt-4 flex items-center gap-4 rounded-xl border border-[#FFB000]/30 bg-[#090b10] p-4 transition hover:border-[#FFB000] hover:bg-[#151b25]"
                  title={`Bekijk ${post.coin.name}`}
                >
                  {post.coin.image_url ? (
                    <img
                      src={post.coin.image_url}
                      alt={`${post.coin.name} logo`}
                      className="h-14 w-14 shrink-0 rounded-xl border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#FFB000]/30 bg-[#FFB000]/10 text-2xl font-black text-[#FFB000]">
                      {post.coin.ticker.slice(0, 1).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-[#FFB000]">
                      ${post.coin.ticker} · {post.coin.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Solana Devnet · Bekijk coin
                    </p>
                    <p className={`mt-2 text-xs font-bold ${
                      post.coin.status === "approved"
                        ? "text-green-400"
                        : post.coin.status === "pending_safety"
                          ? "text-yellow-400"
                          : "text-red-400"
                    }`}>
                      {post.coin.status === "approved"
                        ? "GOEDGEKEURD"
                        : post.coin.status === "pending_safety"
                          ? "VEILIGHEIDSCONTROLE IN AFWACHTING"
                          : "NIET GOEDGEKEURD"}
                    </p>
                  </div>

                  <span className="text-xl text-[#FFB000]">↗</span>
                </Link>
              )}

              {!post.coin && post.coin_ticker && (
                <div className="mt-4 rounded-xl border border-[#FFB000]/30 bg-[#090b10] p-3">
                  <span className="font-semibold text-[#FFB000]">
                    ${post.coin_ticker}
                  </span>
                </div>
              )}

              <p className="mt-3 whitespace-pre-wrap text-white">
                {post.content}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => toggleLike(post.id)}
                  disabled={!connected || likeBusy[post.id]}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                    likeData.liked_by_me
                      ? "border-[#FF3CAC]/60 bg-[#FF3CAC]/10 text-[#FF3CAC]"
                      : "border-[#303744] text-gray-300 hover:border-[#FF3CAC] hover:text-[#FF3CAC]"
                  }`}
                >
                  {likeBusy[post.id]
                    ? "Bezig..."
                    : likeData.liked_by_me
                      ? "♥ Geliket"
                      : "♡ Like"}{" "}
                  ({likeData.count})
                </button>

                <button
                  type="button"
                  onClick={() => toggleComments(post.id)}
                  className="rounded-xl border border-[#303744] px-4 py-2 text-sm font-semibold text-gray-300 transition hover:border-[#FFB000] hover:text-[#FFB000]"
                >
                  {commentsOpen[post.id]
                    ? "Reacties verbergen"
                    : `Reageren (${post.comment_count ?? 0})`}
                </button>
              </div>

              {commentsOpen[post.id] && (
                <div className="mt-4 border-t border-white/10 pt-4">
                  <h3 className="mb-4 font-bold text-[#FFB000]">
                    Reacties
                  </h3>

                  {postComments.length === 0 ? (
                    <p className="mb-4 text-sm text-gray-500">
                      Nog geen reacties. Plaats de eerste reactie!
                    </p>
                  ) : (
                    <div className="mb-5 space-y-4">
                      {postComments.map((comment) => (
                        <div
                          key={comment.id}
                          className="flex items-start gap-3 rounded-xl bg-[#090b10] p-3"
                        >
                          <Avatar
                            url={comment.avatar_url}
                            preset={comment.avatar_preset}
                            size={36}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              {comment.wallet_address ? (
                                <Link
                                  href={`/profile/${encodeURIComponent(comment.wallet_address)}`}
                                  className="text-sm font-semibold text-[#FFB000] hover:underline"
                                >
                                  {comment.username ||
                                    `Trader ${comment.wallet_address.slice(0, 4)}...`}
                                </Link>
                              ) : (
                                <span className="text-sm font-semibold text-[#FFB000]">
                                  Trader
                                </span>
                              )}

                              <span className="text-xs text-gray-500">
                                {new Date(comment.created_at).toLocaleString("nl-NL")}
                              </span>
                            </div>

                            <p className="whitespace-pre-wrap break-words text-sm text-gray-200">
                              {comment.content}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {connected ? (
                    <form
                      onSubmit={(event) =>
                        submitComment(event, post.id)
                      }
                      className="space-y-3"
                    >
                      <textarea
                        maxLength={500}
                        required
                        rows={2}
                        value={draft}
                        onChange={(event) =>
                          setCommentDrafts((previous) => ({
                            ...previous,
                            [post.id]: event.target.value,
                          }))
                        }
                        placeholder="Schrijf een reactie..."
                        className="w-full resize-none rounded-xl border border-[#303744] bg-[#090b10] p-3 text-sm text-white outline-none focus:border-[#FFB000]"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-gray-500">
                          {draft.length}/500 tekens
                        </span>

                        <button
                          type="submit"
                          disabled={
                            commentBusy[post.id] || !draft.trim()
                          }
                          className="rounded-xl bg-[#FFB000] px-5 py-2 font-bold text-[#090b10] disabled:opacity-50"
                        >
                          {commentBusy[post.id]
                            ? "Bezig..."
                            : "Reactie plaatsen"}
                        </button>
                      </div>

                      <p className="text-sm text-[#FFB000]">
                        {commentMessages[post.id] || ""}
                      </p>
                    </form>
                  ) : (
                    <p className="text-sm text-gray-500">
                      Verbind je wallet om te reageren.
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}

        {posts.length === 0 && (
          <p className="text-gray-500">
            Nog geen berichten. Plaats het eerste bericht!
          </p>
        )}
      </div>
    </section>
  );
}
