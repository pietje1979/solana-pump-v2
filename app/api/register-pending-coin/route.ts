import { NextRequest, NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getMint,
} from "@solana/spl-token";
import {
  deserializeMetadata,
} from "@metaplex-foundation/mpl-token-metadata";
import {
  verifyWalletSession,
  walletSessionCookie,
} from "../../../lib/wallet-session";

export const runtime = "nodejs";

const connection = new Connection(
  "https://api.devnet.solana.com",
  "confirmed"
);

const METADATA_PROGRAM_ID = new PublicKey(
  "metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s"
);

function clean(value: unknown): string {
  return String(value ?? "").replace(/\0/g, "").trim();
}

function isPinataUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname === "gateway.pinata.cloud" &&
      url.pathname.startsWith("/ipfs/") &&
      /^[a-zA-Z0-9]+$/.test(url.pathname.slice(6)) &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function getMetadataAddress(mint: PublicKey): PublicKey {
  const [address] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("metadata"),
      METADATA_PROGRAM_ID.toBuffer(),
      mint.toBuffer(),
    ],
    METADATA_PROGRAM_ID
  );

  return address;
}

export async function POST(request: NextRequest) {
  try {
    const sessionToken =
      request.cookies.get(walletSessionCookie)?.value;

    const sessionWallet = verifyWalletSession(sessionToken);

    if (!sessionWallet) {
      return NextResponse.json(
        { error: "Wallet-sessie ontbreekt of is verlopen." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Databaseconfiguratie ontbreekt." },
        { status: 500 }
      );
    }

    const body = await request.json();

    const mintAddress = clean(body.mintAddress);
    const name = clean(body.name);
    const ticker = clean(body.ticker).toUpperCase();
    const description = clean(body.description);
    const imageUrl = clean(body.imageUrl);
    const metadataUrl = clean(body.metadataUrl);
    const transactionSignature = clean(body.transactionSignature);
    const walletAddress = clean(body.walletAddress);

    if (
      !mintAddress ||
      !name ||
      !ticker ||
      !imageUrl ||
      !metadataUrl ||
      !transactionSignature ||
      !walletAddress
    ) {
      return NextResponse.json(
        { error: "Niet alle verplichte gegevens zijn ingevuld." },
        { status: 400 }
      );
    }

    if (name.length > 32 || ticker.length < 2 || ticker.length > 10) {
      return NextResponse.json(
        { error: "Naam of ticker heeft een ongeldige lengte." },
        { status: 400 }
      );
    }

    if (!/^[A-Z0-9]+$/.test(ticker) || description.length > 1000) {
      return NextResponse.json(
        { error: "Ticker of beschrijving is ongeldig." },
        { status: 400 }
      );
    }

    if (!isPinataUrl(imageUrl) || !isPinataUrl(metadataUrl)) {
      return NextResponse.json(
        { error: "Ongeldige Pinata-afbeelding of metadata-URL." },
        { status: 400 }
      );
    }

    let wallet: PublicKey;
    let mint: PublicKey;
    let signature: string;

    try {
      wallet = new PublicKey(walletAddress);
      mint = new PublicKey(mintAddress);
      signature = transactionSignature;

      if (wallet.toBase58() !== walletAddress) {
        throw new Error("Ongeldig walletadres");
      }

      if (mint.toBase58() !== mintAddress) {
        throw new Error("Ongeldig mintadres");
      }
    } catch {
      return NextResponse.json(
        { error: "Walletadres of mintadres is ongeldig." },
        { status: 400 }
      );
    }

    if (sessionWallet !== wallet.toBase58()) {
      return NextResponse.json(
        { error: "De wallet komt niet overeen met de geverifieerde sessie." },
        { status: 403 }
      );
    }

    const parsedTransaction =
      await connection.getParsedTransaction(signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });

    if (!parsedTransaction) {
      return NextResponse.json(
        { error: "Solana-transactie kon niet worden gevonden." },
        { status: 400 }
      );
    }

    const accountKeys =
      parsedTransaction.transaction.message.accountKeys;

    const feePayer = accountKeys[0];

    const walletAccount = accountKeys.find(
      (account) => account.pubkey.equals(wallet)
    );

    const mintAccount = accountKeys.find(
      (account) => account.pubkey.equals(mint)
    );

    const signatures = parsedTransaction.transaction.signatures;

    if (
      !feePayer ||
      !feePayer.pubkey.equals(wallet) ||
      !feePayer.signer ||
      !walletAccount?.signer ||
      !mintAccount?.signer ||
      signatures[0] !== signature
    ) {
      return NextResponse.json(
        { error: "Transactie heeft niet de juiste ondertekenaars." },
        { status: 400 }
      );
    }

    const instructions =
      parsedTransaction.transaction.message.instructions as any[];

    const initializeMintFound = instructions.some((instruction) => {
      if (!instruction.programId.equals(TOKEN_PROGRAM_ID)) {
        return false;
      }

      if (!("parsed" in instruction)) {
        return false;
      }

      const parsed = instruction.parsed;

      return (
        parsed.type === "initializeMint" &&
        parsed.info.mint === mint.toBase58() &&
        parsed.info.mintAuthority === wallet.toBase58() &&
        parsed.info.freezeAuthority === wallet.toBase58() &&
        parsed.info.decimals === 6
      );
    });

    const mintAuthorityRevoked = instructions.some((instruction) => {
      if (!instruction.programId.equals(TOKEN_PROGRAM_ID)) {
        return false;
      }

      if (!("parsed" in instruction)) {
        return false;
      }

      const parsed = instruction.parsed;

      return (
        parsed.type === "setAuthority" &&
        parsed.info.mint === mint.toBase58() &&
        parsed.info.authority === wallet.toBase58() &&
        parsed.info.authorityType === "mintTokens" &&
        parsed.info.newAuthority === null
      );
    });

    const freezeAuthorityRevoked = instructions.some((instruction) => {
      if (!instruction.programId.equals(TOKEN_PROGRAM_ID)) {
        return false;
      }

      if (!("parsed" in instruction)) {
        return false;
      }

      const parsed = instruction.parsed;

      return (
        parsed.type === "setAuthority" &&
        parsed.info.mint === mint.toBase58() &&
        parsed.info.authority === wallet.toBase58() &&
        parsed.info.authorityType === "freezeAccount" &&
        parsed.info.newAuthority === null
      );
    });

    if (
      !initializeMintFound ||
      !mintAuthorityRevoked ||
      !freezeAuthorityRevoked
    ) {
      return NextResponse.json(
        { error: "De vereiste tokeninstructies ontbreken." },
        { status: 400 }
      );
    }

    const metadataAddress = getMetadataAddress(mint);

    const metadataInstructionFound = instructions.some(
      (instruction) => {
        if (!instruction.programId.equals(METADATA_PROGRAM_ID)) {
          return false;
        }

        if ("accounts" in instruction) {
          const accounts = instruction.accounts as PublicKey[];

          return (
            accounts.some((account) =>
              account.equals(metadataAddress)
            ) &&
            accounts.some((account) => account.equals(mint))
          );
        }

        return false;
      }
    );

    if (!metadataInstructionFound) {
      return NextResponse.json(
        { error: "De Metaplex-metadata-instructie ontbreekt." },
        { status: 400 }
      );
    }

    const metadataAccount =
      await connection.getAccountInfo(metadataAddress, "confirmed");

    if (
      !metadataAccount ||
      !metadataAccount.owner.equals(METADATA_PROGRAM_ID)
    ) {
      return NextResponse.json(
        { error: "Metaplex-metadata-account ontbreekt of is ongeldig." },
        { status: 400 }
      );
    }

    const metadata = deserializeMetadata({
      publicKey: metadataAddress.toBase58(),
      executable: metadataAccount.executable,
      owner: metadataAccount.owner.toBase58(),
      lamports: BigInt(metadataAccount.lamports),
      data: new Uint8Array(metadataAccount.data),
    } as unknown as Parameters<typeof deserializeMetadata>[0]);

    if (
      clean(metadata.mint) !== mint.toBase58() ||
      clean(metadata.updateAuthority) !== wallet.toBase58() ||
      clean(metadata.name) !== name ||
      clean(metadata.symbol) !== ticker ||
      clean(metadata.uri) !== metadataUrl
    ) {
      return NextResponse.json(
        { error: "De on-chain metadata komt niet overeen met de opgegeven gegevens." },
        { status: 400 }
      );
    }

    const mintInfo = await getMint(connection, mint);

    if (
      mintInfo.mintAuthority !== null ||
      mintInfo.freezeAuthority !== null
    ) {
      return NextResponse.json(
        { error: "Mint- of freeze-authority is nog actief." },
        { status: 400 }
      );
    }

    const duplicateUrl = new URL(
      `${supabaseUrl}/rest/v1/coins`
    );

    duplicateUrl.searchParams.set("select", "id");
    duplicateUrl.searchParams.set(
      "mint_address",
      `eq.${mint.toBase58()}`
    );
    duplicateUrl.searchParams.set("limit", "1");

    const duplicateResponse = await fetch(duplicateUrl, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
      cache: "no-store",
    });

    if (!duplicateResponse.ok) {
      return NextResponse.json(
        { error: "Controle op dubbele munten is mislukt." },
        { status: 500 }
      );
    }

    const duplicates = await duplicateResponse.json();

    if (Array.isArray(duplicates) && duplicates.length > 0) {
      return NextResponse.json(
        { error: "Deze munt is al geregistreerd." },
        { status: 409 }
      );
    }

    const insertResponse = await fetch(
      `${supabaseUrl}/rest/v1/coins`,
      {
        method: "POST",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          mint_address: mint.toBase58(),
          name,
          ticker,
          description,
          image_url: imageUrl,
          metadata_url: metadataUrl,
          network: "devnet",
          status: "pending_safety",
        }),
        cache: "no-store",
      }
    );

    if (!insertResponse.ok) {
      console.error(
        "Pending coin registration failed:",
        insertResponse.status,
        await insertResponse.text()
      );

      return NextResponse.json(
        { error: "Opslaan van de munt in de database is mislukt." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      status: "pending_safety",
      message: "Munt geregistreerd en wacht op veiligheidscontrole.",
    });
  } catch (error) {
    console.error("Pending coin registration error:", error);

    return NextResponse.json(
      { error: "Er is een interne fout opgetreden bij de registratie." },
      { status: 500 }
    );
  }
}
