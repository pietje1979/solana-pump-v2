import { NextRequest, NextResponse } from "next/server";
import {
  verifyWalletSession,
  walletSessionCookie,
} from "../../../../lib/wallet-session";

export const runtime = "nodejs";

const BUCKET = "trader-avatars";
const MAX_FILE_SIZE = 2 * 1024 * 1024;

const PRESETS = [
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
] as const;

function getConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ""),
    key: process.env.SUPABASE_SECRET_KEY,
  };
}

function getVerifiedWallet(req: NextRequest) {
  return verifyWalletSession(
    req.cookies.get(walletSessionCookie)?.value
  );
}

function detectImage(bytes: Uint8Array) {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { extension: "jpg", mime: "image/jpeg" };
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { extension: "png", mime: "image/png" };
  }

  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { extension: "webp", mime: "image/webp" };
  }

  return null;
}

export async function PATCH(req: NextRequest) {
  const wallet = getVerifiedWallet(req);

  if (!wallet) {
    return NextResponse.json(
      { error: "Verbind en verifieer eerst je wallet." },
      { status: 401 }
    );
  }

  const { url, key } = getConfig();

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const preset = body?.preset;

    if (
      typeof preset !== "string" ||
      !PRESETS.includes(preset as (typeof PRESETS)[number])
    ) {
      return NextResponse.json(
        { error: "Deze standaardavatar is niet toegestaan." },
        { status: 400 }
      );
    }

    const updateResponse = await fetch(
      `${url}/rest/v1/trader_profiles?wallet_address=eq.${encodeURIComponent(wallet)}`,
      {
        method: "PATCH",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          avatar_url: null,
          avatar_preset: preset,
          updated_at: new Date().toISOString(),
        }),
        cache: "no-store",
      }
    );

    if (!updateResponse.ok) {
      return NextResponse.json(
        { error: "Standaardavatar opslaan is mislukt." },
        { status: 500 }
      );
    }

    const updatedProfiles = await updateResponse.json();

    if (!Array.isArray(updatedProfiles) || updatedProfiles.length === 0) {
      return NextResponse.json(
        { error: "Maak eerst je traderprofiel aan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      avatar_preset: preset,
      avatar_url: null,
    });
  } catch {
    return NextResponse.json(
      { error: "Er ging iets mis bij het kiezen van de avatar." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const wallet = getVerifiedWallet(req);

  if (!wallet) {
    return NextResponse.json(
      { error: "Verbind en verifieer eerst je wallet." },
      { status: 401 }
    );
  }

  const { url, key } = getConfig();

  if (!url || !key) {
    return NextResponse.json(
      { error: "Supabase-instellingen ontbreken." },
      { status: 500 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("avatar");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Selecteer eerst een profielfoto." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "De profielfoto moet kleiner zijn dan 2 MB." },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = detectImage(bytes);

    if (!image) {
      return NextResponse.json(
        {
          error:
            "Alleen geldige JPEG-, PNG- en WebP-afbeeldingen zijn toegestaan.",
        },
        { status: 400 }
      );
    }

    const profileCheck = await fetch(
      `${url}/rest/v1/trader_profiles?select=wallet_address&wallet_address=eq.${encodeURIComponent(wallet)}`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        cache: "no-store",
      }
    );

    if (!profileCheck.ok) {
      return NextResponse.json(
        { error: "Profiel controleren is mislukt." },
        { status: 500 }
      );
    }

    const profiles = await profileCheck.json();

    if (!Array.isArray(profiles) || profiles.length === 0) {
      return NextResponse.json(
        { error: "Maak eerst je traderprofiel aan." },
        { status: 404 }
      );
    }

    const path = `${wallet}.${image.extension}`;

    const uploadResponse = await fetch(
      `${url}/storage/v1/object/${BUCKET}/${path}`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": image.mime,
          "x-upsert": "true",
        },
        body: bytes,
        cache: "no-store",
      }
    );

    if (!uploadResponse.ok) {
      return NextResponse.json(
        { error: "Profielfoto uploaden is mislukt." },
        { status: 500 }
      );
    }

    const avatarUrl =
      `${url}/storage/v1/object/public/${BUCKET}/${path}`;

    const updateResponse = await fetch(
      `${url}/rest/v1/trader_profiles?wallet_address=eq.${encodeURIComponent(wallet)}`,
      {
        method: "PATCH",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          avatar_url: avatarUrl,
          avatar_preset: null,
          updated_at: new Date().toISOString(),
        }),
        cache: "no-store",
      }
    );

    if (!updateResponse.ok) {
      return NextResponse.json(
        {
          error:
            "Foto is geüpload, maar het profiel bijwerken is mislukt.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      avatar_url: avatarUrl,
      avatar_preset: null,
    });
  } catch {
    return NextResponse.json(
      { error: "Er ging iets mis bij het uploaden van de profielfoto." },
      { status: 500 }
    );
  }
}
