
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Coin = {
  id: number;
  mint_address: string;
  name: string;
  ticker: string;
  image_url: string | null;
  network: string;
  created_at: string;
  status: string;
};

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    return NextResponse.json(
      { error: "Database-instellingen ontbreken." },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(
      `${url}/rest/v1/coins?select=id,mint_address,name,ticker,image_url,network,created_at,status&network=eq.devnet&order=name.asc&limit=200`,
      {
        headers: {
          apikey: secret,
          Authorization: `Bearer ${secret}`,
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      console.error(
        "Community coins ophalen mislukt:",
        response.status,
        await response.text()
      );

      return NextResponse.json(
        { error: "Coins ophalen is tijdelijk niet mogelijk." },
        { status: 502 }
      );
    }

    const coins: Coin[] = await response.json();

    return NextResponse.json({
      coins,
    });
  } catch (error) {
    console.error("Community coins API fout:", error);

    return NextResponse.json(
      { error: "Verbinding met de database mislukt." },
      { status: 500 }
    );
  }
}

