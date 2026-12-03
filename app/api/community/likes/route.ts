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

  if (!Number.isSafeInteger(id)) {
    return null;
  }

  return id;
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

  const wallet = verifyWalletSession(
    req.cookies.get(walletSessionCookie)?.value
  );

  const query = new URLSearchParams({
    select: "wallet_address",
    post_id: `eq.${postId}`,
  });

  const response = await fetch(
    `${url}/rest/v1/community_post_likes?${query.toString()}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    return NextResponse.json(
      { error: "Likes ophalen mislukt." },
      { status: response.status }
    );
  }

  const likes: { wallet_address: string }[] = await response.json();

  return NextResponse.json({
    count: likes.length,
    liked_by_me: wallet
      ? likes.some((like) => like.wallet_address === wallet)
      : false,
  });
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

  if (!postId) {
    return NextResponse.json(
      { error: "Ongeldig berichtnummer." },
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
    `${url}/rest/v1/community_post_likes`,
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
      }),
    }
  );

  if (response.status === 409) {
    return NextResponse.json({
      success: true,
      liked: true,
      message: "Je hebt dit bericht al geliket.",
    });
  }

  if (!response.ok) {
    return NextResponse.json(
      { error: "Like opslaan mislukt." },
      { status: response.status }
    );
  }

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
          notification_type: "like",
          post_id: postId,
        }),
      }
    );

    if (!notificationResponse.ok) {
      console.error(
        "Community like notification failed:",
        await notificationResponse.text()
      );
    }
  }

  return NextResponse.json({
    success: true,
    liked: true,
  });
}

export async function DELETE(req: NextRequest) {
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

  const postId = getPostId(req.nextUrl.searchParams.get("post_id"));

  if (!postId) {
    return NextResponse.json(
      { error: "Ongeldig berichtnummer." },
      { status: 400 }
    );
  }

  const query = new URLSearchParams({
    post_id: `eq.${postId}`,
    wallet_address: `eq.${wallet}`,
  });

  const response = await fetch(
    `${url}/rest/v1/community_post_likes?${query.toString()}`,
    {
      method: "DELETE",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: "return=minimal",
      },
    }
  );

  if (!response.ok) {
    return NextResponse.json(
      { error: "Like verwijderen mislukt." },
      { status: response.status }
    );
  }

  return NextResponse.json({
    success: true,
    liked: false,
  });
}
