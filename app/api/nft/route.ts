
import { NextRequest, NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getMint,
} from "@solana/spl-token";
import {
  deserializeMetadata,
} from "@metaplex-foundation/mpl-token-metadata";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(request: NextRequest) {
  const walletAddress = request.nextUrl.searchParams.get("wallet");

  if (!walletAddress) {
    return NextResponse.json(
      { error: "Walletadres ontbreekt." },
      { status: 400 }
    );
  }

  try {
    const wallet = new PublicKey(walletAddress);

    const tokenAccounts =
      await connection.getParsedTokenAccountsByOwner(
        wallet,
        { programId: TOKEN_PROGRAM_ID },
        "confirmed"
      );

    const candidates = tokenAccounts.value.filter((account) => {
      const data = account.account.data;

      if (!("parsed" in data)) return false;

      const tokenAmount = data.parsed.info.tokenAmount;

      return (
        tokenAmount.amount === "1" &&
        tokenAmount.decimals === 0
      );
    });

    const uniqueMints = [
      ...new Set(
        candidates.map((account) => {
          const data = account.account.data;
          if (!("parsed" in data)) return "";
          return data.parsed.info.mint as string;
        }).filter(Boolean)
      ),
    ];

    const nfts = [];

    for (const mintAddress of uniqueMints) {
      try {
        const mint = new PublicKey(mintAddress);

        const mintInfo = await getMint(
          connection,
          mint,
          "confirmed",
          TOKEN_PROGRAM_ID
        );

        if (
          mintInfo.decimals !== 0 ||
          mintInfo.supply !== 1n
        ) {
          continue;
        }

        const metadataAddress = getMetadataAddress(mint);
        const metadataAccount =
          await connection.getAccountInfo(
            metadataAddress,
            "confirmed"
          );

        if (
          !metadataAccount ||
          !metadataAccount.owner.equals(METADATA_PROGRAM_ID)
        ) {
          continue;
        }

        const metadata = deserializeMetadata({
          publicKey: metadataAddress.toBase58(),
          executable: metadataAccount.executable,
          owner: metadataAccount.owner.toBase58(),
          lamports: BigInt(metadataAccount.lamports),
          data: new Uint8Array(metadataAccount.data),
        } as unknown as Parameters<typeof deserializeMetadata>[0]);

        nfts.push({
          mint: mint.toBase58(),
          name: clean(metadata.name),
          symbol: clean(metadata.symbol),
          uri: clean(metadata.uri),
          network: "devnet",
        });
      } catch (error) {
        console.error(
          "NFT kon niet worden uitgelezen:",
          mintAddress,
          error
        );
      }
    }

    return NextResponse.json({
      wallet: wallet.toBase58(),
      network: "devnet",
      count: nfts.length,
      nfts,
    });
  } catch (error) {
    console.error("NFT's ophalen mislukt:", error);

    return NextResponse.json(
      { error: "NFT's konden niet worden opgehaald." },
      { status: 502 }
    );
  }
}
