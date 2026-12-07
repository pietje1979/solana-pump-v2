
"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  Connection,
  Keypair,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createInitializeMintInstruction,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  createMetadataAccountV3,
  createMasterEditionV3,
  mplTokenMetadata,
} from "@metaplex-foundation/mpl-token-metadata";
import { createNoopSigner } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  fromWeb3JsPublicKey,
  toWeb3JsInstruction,
} from "@metaplex-foundation/umi-web3js-adapters";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

const umi = createUmi("https://api.devnet.solana.com").use(
  mplTokenMetadata()
);

const TREASURY_WALLET = "9wTe2MV9ZpBM9TdRsSY9vkMVH595YSeDbvoEebnE2E6W";

type UploadResult = {
  success?: boolean;
  url?: string;
  error?: string;
};

async function uploadToPinata(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const result = (await response.json()) as UploadResult;

  if (!response.ok || !result.url) {
    throw new Error(result.error || "Upload naar Pinata mislukt.");
  }

  return result.url;
}

export default function OfficialCollectionAdmin() {
  const { connection } = useConnection();
  const { connected, publicKey, sendTransaction } = useWallet();
  const isTreasuryWallet =
    connected && publicKey?.toBase58() === TREASURY_WALLET;

  const [mounted, setMounted] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [mintAddress, setMintAddress] = useState("");
  const [signature, setSignature] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setStatus("Gebruik een PNG-, JPG- of WEBP-afbeelding.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatus("De afbeelding mag maximaal 5 MB groot zijn.");
      return;
    }

    setImage(file);
    setPreview(URL.createObjectURL(file));
    setStatus("");
  }

  async function createOfficialCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!connected || !publicKey) {
      setStatus("Verbind eerst je Phantom-wallet.");
      return;
    }

    if (!isTreasuryWallet) {
      setStatus("Verkeerde wallet. Verbind de SOLANA.PUMP Treasury Wallet.");
      return;
    }

    if (!image) {
      setStatus("Selecteer eerst een collectieafbeelding.");
      return;
    }

    if (mintAddress) {
      setStatus("Deze pagina heeft al een collectie aangemaakt. Maak geen tweede aan.");
      return;
    }

    setBusy(true);
    setStatus("Stap 1/5: collectieafbeelding uploaden...");

    try {
      const imageUrl = await uploadToPinata(image);

      setStatus("Stap 2/5: collectiemetadata uploaden...");

      const metadata = {
        name: "SOLANA.PUMP Official Collection",
        symbol: "SPCOL",
        description:
          "The official SOLANA.PUMP digital collectibles collection. Built on Trust. Powered by Transparency.",
        image: imageUrl,
        attributes: [
          { trait_type: "Creator", value: "SOLANA.PUMP" },
          { trait_type: "Collection", value: "Official" },
          { trait_type: "Network", value: "Solana Devnet" },
        ],
        properties: {
          category: "image",
          files: [{ uri: imageUrl, type: image.type }],
          creators: [],
        },
      };

      const metadataFile = new File(
        [JSON.stringify(metadata)],
        "solana-pump-official-collection.json",
        { type: "application/json" }
      );

      const metadataUrl = await uploadToPinata(metadataFile);

      setStatus("Stap 3/5: collectie-mint aanmaken...");

      const wallet = publicKey;
      const mint = Keypair.generate();

      const rent =
        await connection.getMinimumBalanceForRentExemption(MINT_SIZE);

      const tokenAccount = getAssociatedTokenAddressSync(
        mint.publicKey,
        wallet,
        false,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID
      );

      const transaction = new Transaction();

      transaction.add(
        SystemProgram.createAccount({
          fromPubkey: wallet,
          newAccountPubkey: mint.publicKey,
          space: MINT_SIZE,
          lamports: rent,
          programId: TOKEN_PROGRAM_ID,
        }),
        createInitializeMintInstruction(
          mint.publicKey,
          0,
          wallet,
          wallet,
          TOKEN_PROGRAM_ID
        )
      );

      const umiWallet = fromWeb3JsPublicKey(wallet);

      const metadataBuilder = createMetadataAccountV3(umi, {
        mint: fromWeb3JsPublicKey(mint.publicKey),
        mintAuthority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        updateAuthority: umiWallet,
        data: {
          name: "SOLANA.PUMP Official Collection",
          symbol: "SPCOL",
          uri: metadataUrl,
          sellerFeeBasisPoints: 0,
          creators: null,
          collection: null,
          uses: null,
        },
        isMutable: true,
        collectionDetails: {
          __kind: "V1",
          size: 0,
        },
      });

      transaction.add(
        ...metadataBuilder.getInstructions().map(toWeb3JsInstruction)
      );

      transaction.add(
        createAssociatedTokenAccountInstruction(
          wallet,
          tokenAccount,
          wallet,
          mint.publicKey,
          TOKEN_PROGRAM_ID,
          ASSOCIATED_TOKEN_PROGRAM_ID
        ),
        createMintToInstruction(
          mint.publicKey,
          tokenAccount,
          wallet,
          1,
          [],
          TOKEN_PROGRAM_ID
        )
      );

      setStatus("Stap 4/5: Metaplex Master Edition toevoegen...");

      const masterEditionBuilder = createMasterEditionV3(umi, {
        mint: fromWeb3JsPublicKey(mint.publicKey),
        updateAuthority: createNoopSigner(umiWallet),
        mintAuthority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        maxSupply: 0,
      });

      transaction.add(
        ...masterEditionBuilder.getInstructions().map(toWeb3JsInstruction)
      );

      const latest = await connection.getLatestBlockhash("confirmed");

      transaction.feePayer = wallet;
      transaction.recentBlockhash = latest.blockhash;
      transaction.partialSign(mint);

      setStatus(
        "Stap 5/5: controleer en bevestig de collectie-aanmaak in Phantom..."
      );

      const txSignature = await sendTransaction(
        transaction,
        connection,
        { preflightCommitment: "confirmed" }
      );

      const confirmation = await connection.confirmTransaction(
        {
          signature: txSignature,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        "confirmed"
      );

      if (confirmation.value.err) {
        throw new Error("De collectie-transactie is mislukt.");
      }

      setMintAddress(mint.publicKey.toBase58());
      setSignature(txSignature);
      setStatus("De officiële collectie is succesvol aangemaakt op Devnet.");
    } catch (error) {
      console.error("Official collection error:", error);
      setStatus(
        error instanceof Error
          ? error.message
          : "Er is iets misgegaan bij het aanmaken."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "42px 5% 80px",
        background:
          "radial-gradient(ellipse at 10% 5%, rgba(0,229,212,.09), transparent 35%), #080A10",
        color: "#F5F5FA",
      }}
    >
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <Link
          href="/nft/official"
          style={{ color: "#00E5D4", textDecoration: "none" }}
        >
          ← Terug naar Official Collection
        </Link>

        <h1 style={{ fontSize: 34, marginTop: 30 }}>
          Official Collection Studio
        </h1>

        <p style={{ color: "#A6A9B8", lineHeight: 1.7 }}>
          Maak de officiële SOLANA.PUMP Collection NFT aan. Deze Collection
          NFT wordt de on-chain basis voor onze vijf zeldzaamheidsklassen.
        </p>

        <div
          style={{
            margin: "25px 0",
            padding: 18,
            border: "1px solid rgba(255,190,70,.35)",
            borderRadius: 12,
            background: "rgba(255,190,70,.06)",
            color: "#FFD38A",
            lineHeight: 1.6,
          }}
        >
          DEVNET TEST — Maak deze collectie slechts één keer aan.
          De collectie wordt aangemaakt op Solana Devnet, niet op Mainnet.
        </div>

        <div style={{ margin: "24px 0" }}>
          <p style={{ color: "#A6A9B8", marginBottom: 10 }}>
            Verbind je wallet om verder te gaan:
          </p>

          {mounted ? (
            <WalletMultiButton />
          ) : (
            <button type="button" disabled>
              Wallet laden...
            </button>
          )}

          <p style={{ color: connected ? "#00E5D4" : "#FFD38A", marginTop: 10 }}>
            {connected && publicKey
              ? isTreasuryWallet
                ? `Treasury Wallet verbonden: ${publicKey.toBase58()}`
                : `Verkeerde wallet: ${publicKey.toBase58()} — verbind de Treasury Wallet.`
              : "Wallet niet verbonden"}
          </p>
        </div>

        <form
          onSubmit={createOfficialCollection}
          style={{
            padding: 26,
            border: "1px solid rgba(0,229,212,.2)",
            borderRadius: 18,
            background: "rgba(17,21,32,.92)",
          }}
        >
          <h2 style={{ color: "#00E5D4", marginTop: 0 }}>
            SOLANA.PUMP Official Collection
          </h2>

          <p style={{ color: "#A6A9B8" }}>
            Naam: SOLANA.PUMP Official Collection
            <br />
            Symbool: SPCOL
            <br />
            Netwerk: Solana Devnet
            <br />
            Master Edition: maxSupply 0
          </p>

          <label
            htmlFor="collection-image"
            style={{ display: "block", margin: "24px 0 10px" }}
          >
            Collectieafbeelding
          </label>

          <input
            id="collection-image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleImage}
            disabled={busy || Boolean(mintAddress)}
          />

          {preview && (
            <img
              src={preview}
              alt="Voorbeeld officiële collectie"
              style={{
                display: "block",
                width: "100%",
                maxWidth: 280,
                marginTop: 20,
                borderRadius: 12,
              }}
            />
          )}

          <button
            type="submit"
            disabled={busy || Boolean(mintAddress) || !isTreasuryWallet}
            style={{
              display: "block",
              width: "100%",
              marginTop: 28,
              padding: "15px 20px",
              border: 0,
              borderRadius: 10,
              background: "#00E5D4",
              color: "#080A10",
              fontWeight: 700,
              cursor: busy || !isTreasuryWallet ? "not-allowed" : "pointer",
              opacity: busy || !isTreasuryWallet ? 0.5 : 1,
            }}
          >
            {busy ? "Bezig..." : "Maak officiële collectie aan"}
          </button>
        </form>

        {status && (
          <p
            style={{
              marginTop: 22,
              padding: 16,
              borderRadius: 10,
              background: "rgba(255,255,255,.05)",
              color: "#D8DCE8",
              overflowWrap: "anywhere",
            }}
          >
            {status}
          </p>
        )}

        {mintAddress && (
          <section
            style={{
              marginTop: 25,
              padding: 22,
              border: "1px solid #00DCCB",
              borderRadius: 14,
              background: "rgba(0,220,203,.06)",
            }}
          >
            <h2 style={{ color: "#00E5D4" }}>Collectie aangemaakt</h2>

            <p>Collection Mint Address:</p>
            <p style={{ overflowWrap: "anywhere" }}>{mintAddress}</p>

            <a
              href={`https://explorer.solana.com/address/${mintAddress}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              style={{ color: "#00E5D4" }}
            >
              Bekijk collectie op Solana Explorer
            </a>

            <p style={{ marginTop: 20 }}>Transactie:</p>
            <a
              href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              style={{ color: "#00E5D4", overflowWrap: "anywhere" }}
            >
              Bekijk mint-transactie
            </a>

            <p style={{ color: "#A6A9B8", lineHeight: 1.6 }}>
              Bewaar het Collection Mint Address. Dit openbare adres hebben
              we nodig om de officiële NFT's later aan deze collectie te
              koppelen en on-chain te verifiëren.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
