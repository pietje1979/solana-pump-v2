import { NextRequest, NextResponse } from "next/server";
import {
  verifyWalletSession,
  walletSessionCookie,
} from "../../../../lib/wallet-session";

export const runtime = "nodejs";

const config = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.SUPABASE_SECRET_KEY,
});

function getPostId(value: string | null) {
  if (!value || !/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const id = Number(value);

  return Number.isSafeInteger(id) ? id : null;
}

export async function GET(req: NextRequest) {
  const { url, key } = config();

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  const postId = getPostId(req.nextUrl.searchParams.get("post_id"));

  if (!postId) {
    return NextResponse.json(
      { error: "Ongeldig berichtnummer." },
      { status: 400 }
    );
  }

  const query = new URLSearchParams({
    select: "id,post_id,wallet_address,content,created_at",
    post_id: `eq.${postId}`,
    order: "created_at.asc",
    limit: "100",
  });

  const response = await fetch(
    `${url}/rest/v1/community_post_comments?${query.toString()}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  const comments = await response.json();

  if (!response.ok || !Array.isArray(comments)) {
    return NextResponse.json(
      { error: "Reacties ophalen mislukt." },
      { status: response.status || 500 }
    );
  }

  const wallets = [
    ...new Set(
      comments
        .map((comment) => comment.wallet_address)
        .filter((wallet): wallet is string => Boolean(wallet))
    ),
  ];

  if (wallets.length === 0) {
    return NextResponse.json(
      comments.map((comment) => ({
        ...comment,
        username: null,
        avatar_url: null,
        avatar_preset: null,
      }))
    );
  }

  const profileQuery = new URLSearchParams({
    select: "wallet_address,username,avatar_url,avatar_preset",
    wallet_address: `in.(${wallets.join(",")})`,
  });

  const profileResponse = await fetch(
    `${url}/rest/v1/trader_profiles?${profileQuery.toString()}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  const profiles = profileResponse.ok
    ? await profileResponse.json()
    : [];

  const profileMap = new Map(
    (Array.isArray(profiles) ? profiles : []).map((profile) => [
      profile.wallet_address,
      {
        username: profile.username,
        avatar_url: profile.avatar_url,
        avatar_preset: profile.avatar_preset,
      },
    ])
  );

  return NextResponse.json(
    comments.map((comment) => ({
      ...comment,
      ...(profileMap.get(comment.wallet_address) || {
        username: null,
        avatar_url: null,
        avatar_preset: null,
      }),
    }))
  );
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

  const body = await req.json().catch(() => null);

  const postId = getPostId(
    typeof body?.post_id === "number"
      ? String(body.post_id)
      : typeof body?.post_id === "string"
        ? body.post_id
        : null
  );

  const content =
    typeof body?.content === "string" ? body.content.trim() : "";

  if (!postId) {
    return NextResponse.json(
      { error: "Ongeldig berichtnummer." },
      { status: 400 }
    );
  }

  if (!content || content.length > 500) {
    return NextResponse.json(
      { error: "Een reactie moet 1 tot 500 tekens bevatten." },
      { status: 400 }
    );
  }

  const postCheck = await fetch(
    `${url}/rest/v1/community_posts?select=id,wallet_address&id=eq.${postId}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  if (!postCheck.ok) {
    return NextResponse.json(
      { error: "Bericht controleren mislukt." },
      { status: 500 }
    );
  }

  const posts = await postCheck.json();

  if (!Array.isArray(posts) || posts.length === 0) {
    return NextResponse.json(
      { error: "Dit bericht bestaat niet." },
      { status: 404 }
    );
  }

  const response = await fetch(
    `${url}/rest/v1/community_post_comments`,
    {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        post_id: postId,
        wallet_address: wallet,
        content,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    return NextResponse.json(
      { error: "Reactie opslaan mislukt." },
      { status: response.status }
    );
  }

  const comment = Array.isArray(data) ? data[0] : data;
  const recipientWallet = posts[0].wallet_address;

  if (recipientWallet && recipientWallet !== wallet) {
    const notificationResponse = await fetch(
      `${url}/rest/v1/community_notifications`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          recipient_wallet: recipientWallet,
          actor_wallet: wallet,
          notification_type: "comment",
          post_id: postId,
          comment_id: comment.id,
        }),
      }
    );

    if (!notificationResponse.ok) {
      console.error(
        "Community comment notification failed:",
        await notificationResponse.text()
      );
    }
  }

  return NextResponse.json(comment, { status: 201 });
}
