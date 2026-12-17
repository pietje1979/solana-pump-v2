
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { checkRateLimit } from "../../../../lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    let rateLimit;

    try {
      rateLimit = await checkRateLimit(req, {
        limit: 5,
        windowSeconds: 300,
        scope: "wallet-challenge",
      });
    } catch {
      return NextResponse.json(
        { error: "Wallet-verificatie is tijdelijk niet beschikbaar." },
        { status: 503 }
      );
    }

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Te veel verificatie-aanvragen. Probeer het later opnieuw." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(
                1,
                Math.ceil(
                  (new Date(rateLimit.resetAt).getTime() - Date.now()) / 1000
                )
              )
            ),
          },
        }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!url || !key) {
      return NextResponse.json(
        { error: "Supabase-instellingen ontbreken." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const wallet =
      typeof body.wallet_address === "string"
        ? body.wallet_address.trim()
        : "";

    try {
      new PublicKey(wallet);
    } catch {
      return NextResponse.json(
        { error: "Ongeldig Solana-walletadres." },
        { status: 400 }
      );
    }

    const nonce = randomBytes(24).toString("hex");
    const message = [
      "SOLANA.PUMP wallet verification",
      `Wallet: ${wallet}`,
      `Nonce: ${nonce}`,
      "This signature verifies wallet ownership. It does not authorize a transaction.",
    ].join("\n");

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const response = await fetch(
      `${url}/rest/v1/wallet_challenges?on_conflict=wallet_address`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          wallet_address: wallet,
          nonce,
          message,
          expires_at: expiresAt,
        }),
      }
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "Wallet-verificatie kon niet worden voorbereid." },
        { status: 500 }
      );
    }

    return NextResponse.json({ nonce, message, expires_at: expiresAt });
  } catch {
    return NextResponse.json(
      { error: "Er ging iets mis bij wallet-verificatie." },
      { status: 500 }
    );
  }
}
