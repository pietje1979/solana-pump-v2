import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "solana_pump_session";
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

function getSecret() {
  const secret = process.env.WALLET_SESSION_SECRET;
  if (!secret || secret.length < 64) {
    throw new Error("Wallet session secret ontbreekt of is te kort.");
  }
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

export function createWalletSession(wallet: string) {
  const payload = Buffer.from(
    JSON.stringify({
      wallet,
      expires: Date.now() + SESSION_DURATION,
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function verifyWalletSession(token?: string) {
  if (!token) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;

    const [payload, signature] = parts;
    const expected = Buffer.from(sign(payload), "base64url");
    const received = Buffer.from(signature, "base64url");

    if (
      expected.length !== received.length ||
      !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    if (
      typeof data.wallet !== "string" ||
      typeof data.expires !== "number" ||
      data.expires <= Date.now()
    ) {
      return null;
    }

    return data.wallet as string;
  } catch {
    return null;
  }
}

export const walletSessionCookie = COOKIE_NAME;
