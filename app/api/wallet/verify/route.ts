
import { NextRequest, NextResponse } from "next/server";
import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import {
  createWalletSession,
  walletSessionCookie,
} from "../../../../lib/wallet-session";
import { checkRateLimit } from "../../../../lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    let rateLimit;

    try {
      rateLimit = await checkRateLimit(req, {
        limit: 10,
        windowSeconds: 300,
        scope: "wallet-verify",
      });
    } catch {
      return NextResponse.json(
        { error: "Wallet-verificatie is tijdelijk niet beschikbaar." },
        { status: 503 }
      );
    }

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Te veel verificatiepogingen. Probeer het later opnieuw." },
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

    const signature =
      typeof body.signature === "string"
        ? body.signature
        : "";

    const nonce =
      typeof body.nonce === "string"
        ? body.nonce
        : "";

    let publicKey: PublicKey;

    try {
      publicKey = new PublicKey(wallet);
    } catch {
      return NextResponse.json(
        { error: "Ongeldig walletadres." },
        { status: 400 }
      );
    }

    if (!signature || !nonce || !/^[a-f0-9]{48}$/.test(nonce)) {
      return NextResponse.json(
        { error: "Verificatiegegevens ontbreken of zijn ongeldig." },
        { status: 400 }
      );
    }

    const challengeResponse = await fetch(
      `${url}/rest/v1/wallet_challenges?wallet_address=eq.${encodeURIComponent(wallet)}&nonce=eq.${encodeURIComponent(nonce)}&select=message,expires_at`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (!challengeResponse.ok) {
      return NextResponse.json(
        { error: "Verificatie kon niet worden opgehaald." },
        { status: 500 }
      );
    }

    const challenges = await challengeResponse.json();
    const challenge = challenges[0];

    if (
      !challenge ||
      new Date(challenge.expires_at).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "Verificatiecode verlopen. Probeer opnieuw." },
        { status: 401 }
      );
    }

    const signatureBytes = Buffer.from(signature, "base64");

    if (
      signatureBytes.length !== 64 ||
      !nacl.sign.detached.verify(
        Buffer.from(challenge.message, "utf8"),
        new Uint8Array(signatureBytes),
        publicKey.toBytes()
      )
    ) {
      return NextResponse.json(
        { error: "Wallet-handtekening is ongeldig." },
        { status: 401 }
      );
    }

    const consumeResponse = await fetch(
      `${url}/rest/v1/rpc/consume_wallet_challenge`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_wallet_address: wallet,
          p_nonce: nonce,
        }),
      }
    );

    if (!consumeResponse.ok || (await consumeResponse.json()) !== true) {
      return NextResponse.json(
        { error: "Verificatiecode is al gebruikt of verlopen." },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      verified: true,
      wallet_address: wallet,
    });

    response.cookies.set(
      walletSessionCookie,
      createWalletSession(wallet),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      }
    );

    return response;
  } catch (error) {
    console.error("Wallet-verificatie fout:", error);

    return NextResponse.json(
      { error: "Er ging iets mis bij wallet-verificatie." },
      { status: 500 }
    );
  }
}
