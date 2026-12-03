import { NextRequest, NextResponse } from "next/server";
import {
  verifyWalletSession,
  walletSessionCookie,
} from "../../../lib/wallet-session";

const config = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.SUPABASE_SECRET_KEY,
});

type PostRow = {
  id: number;
  content: string;
  coin_id: number | null;
  coin_ticker: string | null;
  wallet_address: string | null;
  created_at: string;
};

type TraderProfile = {
  wallet_address: string;
  username: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
};

type PostStats = {
  post_id: number;
  like_count: number;
  comment_count: number;
};

type CoinRow = {
  id: number;
  mint_address: string;
  name: string;
  ticker: string;
  image_url: string | null;
  network: string;
  status: string;
};

export async function GET(req: NextRequest) {
  const { url, key } = config();

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  const wallet = req.nextUrl.searchParams.get("wallet_address");
  const filter = wallet
    ? `&wallet_address=eq.${encodeURIComponent(wallet)}`
    : "";

  const response = await fetch(
    `${url}/rest/v1/community_posts?select=id,content,coin_id,coin_ticker,wallet_address,created_at&order=created_at.desc&limit=50${filter}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  const posts: PostRow[] = await response.json();

  if (!response.ok) {
    return NextResponse.json(posts, { status: response.status });
  }

  if (posts.length === 0) {
    return NextResponse.json([]);
  }

  const postIds = posts.map((post) => post.id);
  const postIdFilter = postIds.join(",");

  const statsResponse = await fetch(
    `${url}/rest/v1/community_post_stats?select=post_id,like_count,comment_count&post_id=in.(${postIdFilter})`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  if (!statsResponse.ok) {
    console.error("Community-statistieken ophalen mislukt.");
    return NextResponse.json(
      { error: "Community-statistieken ophalen mislukt." },
      { status: 500 }
    );
  }

  const stats: PostStats[] = await statsResponse.json();

  const statsMap = new Map(
    stats.map((item) => [
      item.post_id,
      {
        like_count: Number(item.like_count) || 0,
        comment_count: Number(item.comment_count) || 0,
      },
    ])
  );

  const wallets = [
    ...new Set(
      posts
        .map((post) => post.wallet_address)
        .filter((address): address is string => Boolean(address))
    ),
  ];

  let profiles: TraderProfile[] = [];

  if (wallets.length > 0) {
    const profileResponse = await fetch(
      `${url}/rest/v1/trader_profiles?select=wallet_address,username,avatar_url,avatar_preset&wallet_address=in.(${wallets.join(",")})`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (profileResponse.ok) {
      profiles = await profileResponse.json();
    }
  }

  const profileMap = new Map(
    profiles.map((profile) => [
      profile.wallet_address,
      {
        username: profile.username,
        avatar_url: profile.avatar_url,
        avatar_preset: profile.avatar_preset,
      },
    ])
  );

  const coinIds = [
    ...new Set(
      posts
        .map((post) => post.coin_id)
        .filter((id): id is number => id !== null)
    ),
  ];

  let coins: CoinRow[] = [];

  if (coinIds.length > 0) {
    const coinResponse = await fetch(
      `${url}/rest/v1/coins?select=id,mint_address,name,ticker,image_url,network,status&id=in.(${coinIds.join(",")})`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (coinResponse.ok) {
      coins = await coinResponse.json();
    }
  }

  const coinMap = new Map(
    coins.map((coin) => [coin.id, coin])
  );

  const result = posts.map((post) => {
    const profile = post.wallet_address
      ? profileMap.get(post.wallet_address)
      : undefined;

    const postStats = statsMap.get(post.id);

    return {
      ...post,
      username: profile?.username ?? null,
      avatar_url: profile?.avatar_url ?? null,
      avatar_preset: profile?.avatar_preset ?? null,
      like_count: postStats?.like_count ?? 0,
      comment_count: postStats?.comment_count ?? 0,
      coin: post.coin_id ? coinMap.get(post.coin_id) ?? null : null,
    };
  });

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const { url, key } = config();

  const wallet = verifyWalletSession(
    req.cookies.get(walletSessionCookie)?.value
  );

  if (!wallet) {
    return NextResponse.json(
      { error: "Verbind en verifieer eerst je wallet." },
      { status: 401 }
    );
  }

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  let body: { content?: unknown; coin_id?: unknown };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Ongeldige aanvraag." },
      { status: 400 }
    );
  }

  const content =
    typeof body.content === "string" ? body.content.trim() : "";

  if (!content || content.length > 500) {
    return NextResponse.json(
      { error: "Bericht moet 1 tot 500 tekens bevatten." },
      { status: 400 }
    );
  }

  let coinId: number | null = null;
  let coinTicker: string | null = null;

  if (body.coin_id !== undefined && body.coin_id !== null && body.coin_id !== "") {
    const parsedId = Number(body.coin_id);

    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
      return NextResponse.json(
        { error: "Ongeldige coin-selectie." },
        { status: 400 }
      );
    }

    const coinResponse = await fetch(
      `${url}/rest/v1/coins?select=id,ticker,network&id=eq.${parsedId}&limit=1`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (!coinResponse.ok) {
      return NextResponse.json(
        { error: "Coin controleren is mislukt." },
        { status: 502 }
      );
    }

    const matchingCoins: {
      id: number;
      ticker: string;
      network: string;
    }[] = await coinResponse.json();

    const selectedCoin = matchingCoins[0];

    if (!selectedCoin || selectedCoin.network !== "devnet") {
      return NextResponse.json(
        { error: "Deze coin bestaat niet of is niet beschikbaar op Devnet." },
        { status: 400 }
      );
    }

    coinId = selectedCoin.id;
    coinTicker = selectedCoin.ticker;
  }

  const response = await fetch(
    `${url}/rest/v1/community_posts`,
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        content,
        coin_id: coinId,
        coin_ticker: coinTicker,
        wallet_address: wallet,
      }),
    }
  );

  const data = await response.json();

  return NextResponse.json(
    Array.isArray(data) ? data[0] : data,
    { status: response.ok ? 201 : response.status }
  );
}
