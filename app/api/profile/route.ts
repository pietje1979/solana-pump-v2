
import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import {
  verifyWalletSession,
  walletSessionCookie,
} from "../../../lib/wallet-session";

const config = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.SUPABASE_SECRET_KEY,
});

export async function GET(req: NextRequest) {
  const { url, key } = config();

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  const wallet = req.nextUrl.searchParams.get("wallet_address") || "";

  try {
    new PublicKey(wallet);
  } catch {
    return NextResponse.json(
      { error: "Ongeldig walletadres." },
      { status: 400 }
    );
  }

  const query = new URLSearchParams({
    select:
      "wallet_address,username,bio,avatar_url,avatar_preset,created_at,updated_at",
    wallet_address: `eq.${wallet}`,
  });

  const response = await fetch(
    `${url}/rest/v1/trader_profiles?${query.toString()}`,
    {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      cache: "no-store",
    }
  );

  const data = await response.json();

  return NextResponse.json(
    Array.isArray(data) ? data[0] || null : data,
    { status: response.status }
  );
}

export async function PUT(req: NextRequest) {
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
    const username =
      typeof body.username === "string" ? body.username.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";

    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      return NextResponse.json(
        {
          error:
            "Gebruikersnaam moet 3 tot 20 letters, cijfers of underscores bevatten.",
        },
        { status: 400 }
      );
    }

    if (bio.length > 160) {
      return NextResponse.json(
        { error: "Biografie mag maximaal 160 tekens bevatten." },
        { status: 400 }
      );
    }

    const response = await fetch(
      `${url}/rest/v1/trader_profiles?on_conflict=wallet_address`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          wallet_address: wallet,
          username,
          bio,
          updated_at: new Date().toISOString(),
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            "Profiel opslaan mislukt. Controleer of de gebruikersnaam beschikbaar is.",
        },
        { status: response.status }
      );
    }

    return NextResponse.json(
      Array.isArray(data) ? data[0] : data
    );
  } catch {
    return NextResponse.json(
      { error: "Er ging iets mis bij het opslaan van het profiel." },
      { status: 500 }
    );
  }
}
