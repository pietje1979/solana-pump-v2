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

export async function GET(req: NextRequest) {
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

  const query = new URLSearchParams({
    select:
      "id,recipient_wallet,actor_wallet,notification_type,post_id,comment_id,is_read,created_at",
    recipient_wallet: `eq.${wallet}`,
    order: "created_at.desc",
    limit: "50",
  });

  const response = await fetch(
    `${url}/rest/v1/community_notifications?${query}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  const notifications = await response.json();

  if (!response.ok) {
    return NextResponse.json(
      { error: "Meldingen ophalen mislukt." },
      { status: response.status }
    );
  }

  if (!Array.isArray(notifications) || notifications.length === 0) {
    return NextResponse.json([]);
  }

  const wallets = [
    ...new Set(
      notifications.map((item) => item.actor_wallet)
    ),
  ];

  const profileQuery = new URLSearchParams({
    select: "wallet_address,username,avatar_url,avatar_preset",
    wallet_address: `in.(${wallets.join(",")})`,
  });

  const profileResponse = await fetch(
    `${url}/rest/v1/trader_profiles?${profileQuery}`,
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
    profiles.map((profile: {
      wallet_address: string;
      username: string | null;
      avatar_url: string | null;
      avatar_preset: string | null;
    }) => [profile.wallet_address, profile])
  );

  return NextResponse.json(
    notifications.map((notification: {
      actor_wallet: string;
    }) => ({
      ...notification,
      actor_profile:
        profileMap.get(notification.actor_wallet) || null,
    }))
  );
}

export async function PATCH(req: NextRequest) {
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

  try {
    const body = await req.json();

    const query = new URLSearchParams({
      recipient_wallet: `eq.${wallet}`,
    });

    if (body.id !== undefined) {
      const id = String(body.id);

      if (!/^[1-9]\d*$/.test(id)) {
        return NextResponse.json(
          { error: "Ongeldig meldingsnummer." },
          { status: 400 }
        );
      }

      query.set("id", `eq.${id}`);
    } else if (body.all === true) {
      query.set("is_read", "eq.false");
    } else {
      return NextResponse.json(
        { error: "Geef een meldingsnummer of all=true op." },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${url}/rest/v1/community_notifications?${query}`,
      {
        method: "PATCH",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ is_read: true }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: "Melding bijwerken mislukt." },
        { status: response.status }
      );
    }

    return NextResponse.json({
      success: true,
      updated: Array.isArray(data) ? data.length : 0,
    });
  } catch {
    return NextResponse.json(
      { error: "Ongeldige aanvraag." },
      { status: 400 }
    );
  }
}
