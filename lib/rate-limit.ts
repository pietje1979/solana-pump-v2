import { createHmac } from "node:crypto";

type RateLimitOptions = {
  limit: number;
  windowSeconds: number;
  scope?: string;
};

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: string;
};

export async function checkRateLimit(
  request: Request,
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseSecret = process.env.SUPABASE_SECRET_KEY;
  const hmacSecret = process.env.RATE_LIMIT_HMAC_SECRET;

  if (!supabaseUrl || !supabaseSecret || !hmacSecret) {
    throw new Error("Rate-limitconfiguratie ontbreekt.");
  }

  if (hmacSecret.length < 64) {
    throw new Error("RATE_LIMIT_HMAC_SECRET moet minimaal 64 tekens bevatten.");
  }

  if (
    !Number.isInteger(options.limit) ||
    options.limit < 1 ||
    !Number.isInteger(options.windowSeconds) ||
    options.windowSeconds < 1
  ) {
    throw new Error("Ongeldige rate-limitinstellingen.");
  }

  const scope = options.scope ?? "raydium-check";

  if (!/^[a-z0-9-]{1,64}$/.test(scope)) {
    throw new Error("Ongeldige rate-limitroute.");
  }

  let clientIdentity: string;

  if (process.env.NODE_ENV === "development") {
    clientIdentity = "local-development";
  } else {
    const ip = request.headers.get("x-real-ip")?.trim();

    if (!ip || ip.length > 128) {
      throw new Error("Betrouwbaar client-IP-adres ontbreekt.");
    }

    clientIdentity = ip;
  }

  const keyHash = createHmac("sha256", hmacSecret)
    .update(`solana-pump:mainnet:${scope}:${clientIdentity}`)
    .digest("hex");

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/check_api_rate_limit`,
    {
      method: "POST",
      headers: {
        apikey: supabaseSecret,
        Authorization: `Bearer ${supabaseSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_key_hash: keyHash,
        p_limit: options.limit,
        p_window_seconds: options.windowSeconds,
      }),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error("Centrale rate-limitcontrole is niet beschikbaar.");
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length !== 1) {
    throw new Error("Ongeldig antwoord van rate-limitdatabase.");
  }

  const result = data[0];

  if (
    typeof result.allowed !== "boolean" ||
    typeof result.remaining !== "number" ||
    typeof result.reset_at !== "string"
  ) {
    throw new Error("Ongeldig rate-limitresultaat.");
  }

  return {
    allowed: result.allowed,
    remaining: result.remaining,
    resetAt: result.reset_at,
  };
}
