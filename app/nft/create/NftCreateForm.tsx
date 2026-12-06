
"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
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

const umi = createUmi("https://api.devnet.solana.com").use(
  mplTokenMetadata()
);

type UploadResult = {
  success?: boolean;
  url?: string;
  error?: string;
};

async function uploadToPinata(file: File): Promise<UploadResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const result = await response.json();

  if (!response.ok || !result.url) {
    throw new Error(result.error || "Upload naar Pinata mislukt.");
  }

  return result;
}

export default function NftCreateForm() {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [collection, setCollection] = useState("");
  const [category, setCategory] = useState("Art");
  const [rarity, setRarity] = useState("Common");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [mintAddress, setMintAddress] = useState("");
  const [signature, setSignature] = useState("");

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

    setSelectedImage(file);

    const reader = new FileReader();

    reader.onload = () => {
      setImagePreview(String(reader.result));
      setStatus("");
    };

    reader.readAsDataURL(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    if (!connected || !publicKey) {
      setStatus("Verbind eerst je Phantom-wallet.");
      return;
    }

    if (!selectedImage) {
      setStatus("Selecteer eerst een NFT-afbeelding.");
      return;
    }

    if (!name.trim() || name.trim().length > 32) {
      setStatus("De NFT-naam moet tussen 1 en 32 tekens bevatten.");
      return;
    }

    setBusy(true);
    setStatus("");
    setMintAddress("");
    setSignature("");

    try {
      setStatus("Stap 1/5: NFT-afbeelding uploaden naar Pinata...");

      const imageUpload = await uploadToPinata(selectedImage);

      if (!imageUpload.url) {
        throw new Error("Geen afbeeldingslink ontvangen van Pinata.");
      }

      setStatus("Stap 2/5: NFT-metadata uploaden naar Pinata...");

      const metadata = {
        name: name.trim(),
        symbol: "SPNFT",
        description: description.trim(),
        image: imageUpload.url,
        external_url: "https://solana-pump-v2-pi.vercel.app/",
        attributes: [
          { trait_type: "Category", value: category },
          { trait_type: "Rarity", value: rarity },
          ...(collection.trim()
            ? [{ trait_type: "Collection", value: collection.trim() }]
            : []),
        ],
        properties: {
          category: "image",
          files: [
            {
              uri: imageUpload.url,
              type: selectedImage.type,
            },
          ],
          creators: [],
        },
      };

      const metadataFile = new File(
        [JSON.stringify(metadata, null, 2)],
        "nft-metadata.json",
        { type: "application/json" }
      );

      const metadataUpload = await uploadToPinata(metadataFile);

      if (!metadataUpload.url) {
        throw new Error("Geen metadata-link ontvangen van Pinata.");
      }

      setStatus("Stap 3/5: NFT-transactie voorbereiden...");

      const wallet = publicKey;
      const mint = Keypair.generate();
      const decimals = 0;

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
          decimals,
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
          name: name.trim(),
          symbol: "SPNFT",
          uri: metadataUpload.url,
          sellerFeeBasisPoints: 0,
          creators: null,
          collection: null,
          uses: null,
        },
        isMutable: true,
        collectionDetails: null,
      });

      const metadataInstructions =
        metadataBuilder.getInstructions().map(toWeb3JsInstruction);

      transaction.add(...metadataInstructions);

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

      const masterEditionBuilder = createMasterEditionV3(umi, {
        mint: fromWeb3JsPublicKey(mint.publicKey),
        updateAuthority: createNoopSigner(umiWallet),
        mintAuthority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        maxSupply: 0,
      });

      const masterEditionInstructions =
        masterEditionBuilder.getInstructions().map(toWeb3JsInstruction);

      transaction.add(...masterEditionInstructions);

      const latest = await connection.getLatestBlockhash("confirmed");

      transaction.feePayer = wallet;
      transaction.recentBlockhash = latest.blockhash;
      transaction.partialSign(mint);

      setStatus(
        "Stap 4/5: controleer de NFT-transactie in Phantom en bevestig deze..."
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
        throw new Error("De NFT-transactie is niet geslaagd.");
      }

      const createdMint = mint.publicKey.toBase58();

      setMintAddress(createdMint);
      setSignature(txSignature);

      setStatus(
        "Stap 5/5: NFT aangemaakt! Controleer nu je Phantom-wallet en Mijn collectie."
      );
    } catch (error) {
      console.error("NFT minten mislukt:", error);

      setStatus(
        error instanceof Error
          ? error.message
          : "Er is iets misgegaan bij het aanmaken van de NFT."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="nft-create-page">
      <section className="nft-create-hero">
        <p className="nft-create-eyebrow">SOLANA.PUMP CREATOR STUDIO</p>
        <h1>
          CREATE YOUR <span>NFT</span>
        </h1>
        <p>
          Turn your creativity into a digital collectible.
          Build your own NFT and collection on Solana.
        </p>
      </section>

      <form className="nft-create-layout" onSubmit={handleSubmit}>
        <section className="nft-create-panel">
          <div className="nft-create-section-heading">
            <span>01</span>
            <div>
              <h2>NFT Artwork</h2>
              <p>Upload the image for your digital collectible.</p>
            </div>
          </div>

          <label className="nft-upload-area">
            {imagePreview ? (
              <img src={imagePreview} alt="NFT preview" />
            ) : (
              <>
                <span className="nft-upload-icon">✦</span>
                <strong>Drop your artwork here</strong>
                <span>or click to browse your files</span>
                <small>PNG, JPG or WEBP · Maximum 5 MB</small>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImage}
              disabled={busy}
            />
          </label>

          <div className="nft-create-section-heading">
            <span>02</span>
            <div>
              <h2>NFT Details</h2>
              <p>Give your collectible its own identity.</p>
            </div>
          </div>

          <label className="nft-field">
            <span>NFT Name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Cosmic Guardian"
              maxLength={32}
              required
              disabled={busy}
            />
          </label>

          <label className="nft-field">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Tell the story behind your NFT..."
              maxLength={1000}
              rows={5}
              disabled={busy}
            />
            <small>{description.length}/1000 characters</small>
          </label>

          <div className="nft-create-fields">
            <label className="nft-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                disabled={busy}
              >
                <option>Art</option>
                <option>Gaming</option>
                <option>Collectibles</option>
                <option>Avatars</option>
              </select>
            </label>

            <label className="nft-field">
              <span>Rarity</span>
              <select
                value={rarity}
                onChange={(event) => setRarity(event.target.value)}
                disabled={busy}
              >
                <option>Common</option>
                <option>Rare</option>
                <option>Epic</option>
                <option>Legendary</option>
                <option>Mythic</option>
              </select>
            </label>
          </div>

          <div className="nft-create-section-heading">
            <span>03</span>
            <div>
              <h2>Collection</h2>
              <p>Choose where your NFT belongs.</p>
            </div>
          </div>

          <label className="nft-field">
            <span>Collection Name</span>
            <input
              value={collection}
              onChange={(event) => setCollection(event.target.value)}
              placeholder="e.g. My Digital Universe"
              maxLength={50}
              disabled={busy}
            />
          </label>

          <div className="nft-create-note">
            <strong>✦ Your own collection</strong>
            <p>
              This form is for community-created NFTs. The official
              SOLANA.PUMP collection is managed separately.
            </p>
          </div>

          <button
            className="nft-create-submit"
            type="submit"
            disabled={busy || !connected}
          >
            {busy ? "MINTING NFT..." : "MINT NFT ON DEVNET"}
            <span>✦</span>
          </button>

          {!connected && (
            <p className="nft-create-status" role="status">
              Verbind eerst je Phantom-wallet via de knop rechtsboven.
            </p>
          )}

          {status && (
            <p className="nft-create-status" role="status">
              {status}
            </p>
          )}

          {mintAddress && (
            <div className="nft-create-status" role="status">
              <strong>NFT mintadres</strong>
              <p>{mintAddress}</p>
              <a
                href={`https://explorer.solana.com/address/${mintAddress}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
              >
                Bekijk NFT op Solana Explorer ↗
              </a>
              {signature && (
                <p>
                  <a
                    href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Bekijk transactie ↗
                  </a>
                </p>
              )}
            </div>
          )}

          <p className="nft-create-disclaimer">
            Solana Devnet test NFT — geen echte marktwaarde.
            De transactie vereist goedkeuring in je Phantom-wallet.
          </p>
        </section>

        <aside className="nft-create-preview-panel">
          <p className="nft-create-preview-label">LIVE PREVIEW</p>
          <div className="nft-create-preview-card">
            <div className="nft-create-preview-art">
              {imagePreview ? (
                <img src={imagePreview} alt="NFT artwork preview" />
              ) : (
                <span>✦</span>
              )}
            </div>
            <div className="nft-create-preview-info">
              <span>{category} · {rarity}</span>
              <h3>{name || "Your NFT Name"}</h3>
              <p>{collection || "Your Collection"}</p>
            </div>
          </div>
          <div className="nft-create-preview-tip">
            <strong>Creator tip</strong>
            <p>
              Choose original artwork and write a description
              that tells collectors what makes your NFT special.
            </p>
          </div>
        </aside>
      </form>
    </main>
  );
}
