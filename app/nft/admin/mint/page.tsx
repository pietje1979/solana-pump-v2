"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import SiteHeader from "../../../components/SiteHeader";
import {
  Connection,
  Keypair,
  PublicKey,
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
  findMetadataPda,
  verifyCollectionV1,
  updateV1,
  mplTokenMetadata,
} from "@metaplex-foundation/mpl-token-metadata";
import { createNoopSigner } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  fromWeb3JsPublicKey,
  toWeb3JsInstruction,
} from "@metaplex-foundation/umi-web3js-adapters";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import "../../create/create.css";

const umi = createUmi("https://api.devnet.solana.com").use(
  mplTokenMetadata()
);

// Nieuwe officiële SOLANA.PUMP-collectie op Devnet.
const OFFICIAL_COLLECTION_MINT = new PublicKey(
  "CEhovBbPFLgRWNGfj5QuToHHwpXWpuoPwqjCXEF6Dbp9"
);

// Alleen de Treasury Wallet mag officiële collectie-items verifiëren.
const OFFICIAL_COLLECTION_AUTHORITY =
  "9wTe2MV9ZpBM9TdRsSY9vkMVH595YSeDbvoEebnE2E6W";

const GENESIS_ROBOT_MINT = new PublicKey(
  "HGx9Xg6cGZKcMFTJU4NgPy5jQ6GoVhwN6hNhRT5SMG9i"
);

const GENESIS_ROBOT_METADATA_URI =
  "https://gateway.pinata.cloud/ipfs/bafkreigf2gtzndc4tajg4dpufkx3zqsc7sam7ido5cooktz5sysikialqi";

const RARITIES = ["Common", "Rare", "Epic", "Legendary", "Mythic"];

type UploadResult = {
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

export default function OfficialNftMintPage() {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction } = useWallet();

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rarity, setRarity] = useState("Common");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [updatingMetadata, setUpdatingMetadata] = useState(false);
  const [mintAddress, setMintAddress] = useState("");
  const [signature, setSignature] = useState("");

  const isAuthorized =
    connected &&
    publicKey?.toBase58() === OFFICIAL_COLLECTION_AUTHORITY;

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

  async function handleGenesisMetadataUpdate() {
    if (busy || updatingMetadata) return;

    if (!connected || !publicKey || !isAuthorized) {
      setStatus("Verbind de officiële Treasury Wallet om deze update uit te voeren.");
      return;
    }

    setUpdatingMetadata(true);
    setStatus("Genesis Robot #001 metadata-update voorbereiden...");
    setSignature("");

    try {
      const umiWallet = fromWeb3JsPublicKey(publicKey);
      const umiMint = fromWeb3JsPublicKey(GENESIS_ROBOT_MINT);

      const updateBuilder = updateV1(umi, {
        mint: umiMint,
        authority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        data: {
          name: "SOLANA.PUMP Genesis Robot #001",
          symbol: "SPNFT",
          uri: GENESIS_ROBOT_METADATA_URI,
          sellerFeeBasisPoints: 0,
          creators: null,
        },
      });

      const transaction = new Transaction();
      transaction.add(
        ...updateBuilder.getInstructions().map(toWeb3JsInstruction)
      );

      const latest = await connection.getLatestBlockhash("confirmed");
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = latest.blockhash;

      setStatus("Controleer en bevestig de metadata-update in Phantom...");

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
        throw new Error("De metadata-update is niet geslaagd.");
      }

      setMintAddress(GENESIS_ROBOT_MINT.toBase58());
      setSignature(txSignature);
      setStatus("Genesis Robot #001 metadata succesvol bijgewerkt op Solana Devnet.");
    } catch (error) {
      console.error("Genesis Robot metadata-update mislukt:", error);
      setStatus(
        error instanceof Error
          ? error.message
          : "De metadata-update is mislukt."
      );
    } finally {
      setUpdatingMetadata(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy) return;

    if (!connected || !publicKey) {
      setStatus("Verbind eerst je Phantom-wallet.");
      return;
    }

    if (publicKey.toBase58() !== OFFICIAL_COLLECTION_AUTHORITY) {
      setStatus(
        "Geen toegang. Verbind de wallet die beheerder is van de officiële collectie."
      );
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

    if (description.trim().length > 1000) {
      setStatus("De beschrijving mag maximaal 1000 tekens bevatten.");
      return;
    }

    setBusy(true);
    setStatus("");
    setMintAddress("");
    setSignature("");

    try {
      setStatus("Stap 1/6: artwork uploaden naar Pinata...");
      const imageUpload = await uploadToPinata(selectedImage);

      if (!imageUpload.url) {
        throw new Error("Geen afbeeldingslink ontvangen van Pinata.");
      }

      setStatus("Stap 2/6: officiële NFT-metadata uploaden...");

      const metadata = {
        name: name.trim(),
        symbol: "SPNFT",
        description: description.trim(),
        image: imageUpload.url,
        external_url: "https://solana-pump-v2-pi.vercel.app/",
        attributes: [
          { trait_type: "Collection", value: "SOLANA.PUMP Official Collection" },
          { trait_type: "Rarity", value: rarity },
          { trait_type: "Creator", value: "SOLANA.PUMP" },
          { trait_type: "Network", value: "Solana Devnet" },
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
        "official-nft-metadata.json",
        { type: "application/json" }
      );

      const metadataUpload = await uploadToPinata(metadataFile);

      if (!metadataUpload.url) {
        throw new Error("Geen metadata-link ontvangen van Pinata.");
      }

      setStatus("Stap 3/6: NFT en Master Edition voorbereiden...");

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
      const umiMint = fromWeb3JsPublicKey(mint.publicKey);
      const umiCollection = fromWeb3JsPublicKey(
        OFFICIAL_COLLECTION_MINT
      );

      const metadataBuilder = createMetadataAccountV3(umi, {
        mint: umiMint,
        mintAuthority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        updateAuthority: umiWallet,
        data: {
          name: name.trim(),
          symbol: "SPNFT",
          uri: metadataUpload.url,
          sellerFeeBasisPoints: 0,
          creators: null,
          collection: {
            key: umiCollection,
            verified: false,
          },
          uses: null,
        },
        isMutable: true,
        collectionDetails: null,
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

      const masterEditionBuilder = createMasterEditionV3(umi, {
        mint: umiMint,
        updateAuthority: createNoopSigner(umiWallet),
        mintAuthority: createNoopSigner(umiWallet),
        payer: createNoopSigner(umiWallet),
        maxSupply: 0,
      });

      transaction.add(
        ...masterEditionBuilder.getInstructions().map(toWeb3JsInstruction)
      );

      setStatus("Stap 4/6: officiële collectie-verificatie toevoegen...");

      const metadataPda = findMetadataPda(umi, { mint: umiMint });

      const verificationBuilder = verifyCollectionV1(umi, {
        authority: createNoopSigner(umiWallet),
        metadata: metadataPda,
        collectionMint: umiCollection,
      });

      transaction.add(
        ...verificationBuilder.getInstructions().map(toWeb3JsInstruction)
      );

      const latest = await connection.getLatestBlockhash("confirmed");
      transaction.feePayer = wallet;
      transaction.recentBlockhash = latest.blockhash;
      transaction.partialSign(mint);

      setStatus(
        "Stap 5/6: controleer en bevestig de officiële NFT-transactie in Phantom..."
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
        throw new Error("De officiële NFT-transactie is niet geslaagd.");
      }

      setMintAddress(mint.publicKey.toBase58());
      setSignature(txSignature);
      setStatus(
        "Stap 6/6: officiële NFT aangemaakt en de collectie-verificatie is bevestigd op Devnet."
      );
    } catch (error) {
      console.error("Officiële NFT mint mislukt:", error);
      setStatus(
        error instanceof Error
          ? error.message
          : "Er is iets misgegaan bij het aanmaken van de officiële NFT."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />

      <main className="nft-create-page">
        <section className="nft-create-hero">
          <p className="nft-create-eyebrow">SOLANA.PUMP OFFICIAL STUDIO</p>
          <h1>
            OFFICIAL <span>NFT MINT</span>
          </h1>
          <p>
            Create official SOLANA.PUMP collectibles and verify them
            on-chain in our existing official collection.
          </p>
        </section>

        <form className="nft-create-layout" onSubmit={handleSubmit}>
          <section className="nft-create-panel">
            <div className="nft-create-note">
              <strong>Official collection · Devnet</strong>
              <p>
                Bestaande collectie:{" "}
                {OFFICIAL_COLLECTION_MINT.toBase58()}
              </p>
              <p>
                Alleen de officiële collectiebeheerder kan NFT's minten
                en de collectie-verificatie uitvoeren.
              </p>
            </div>

            <div className="nft-create-section-heading">
              <span>01</span>
              <div>
                <h2>NFT Artwork</h2>
                <p>Upload het artwork van de officiële collectible.</p>
              </div>
            </div>

            <label className="nft-upload-area">
              {imagePreview ? (
                <img src={imagePreview} alt="Official NFT preview" />
              ) : (
                <>
                  <span className="nft-upload-icon">✦</span>
                  <strong>Upload official artwork</strong>
                  <span>Klik om een afbeelding te kiezen</span>
                  <small>PNG, JPG of WEBP · Maximaal 5 MB</small>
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
                <h2>Official NFT Details</h2>
                <p>Geef de collectible zijn officiële identiteit.</p>
              </div>
            </div>

            <label className="nft-field">
              <span>NFT Name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Bijvoorbeeld: Genesis Robot #011"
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
                placeholder="Beschrijf deze officiële SOLANA.PUMP collectible..."
                maxLength={1000}
                rows={5}
                disabled={busy}
              />
              <small>{description.length}/1000 tekens</small>
            </label>

            <div className="nft-create-section-heading">
              <span>03</span>
              <div>
                <h2>Official Rarity</h2>
                <p>Kies een van de vijf vaste zeldzaamheidsklassen.</p>
              </div>
            </div>

            <label className="nft-field">
              <span>Rarity Class</span>
              <select
                value={rarity}
                onChange={(event) => setRarity(event.target.value)}
                disabled={busy}
              >
                {RARITIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <div className="nft-create-note">
              <strong>On-chain collectiecontrole</strong>
              <p>
                De NFT krijgt de bestaande officiële collectie als
                collectie-verwijzing. Daarna wordt de verificatie met
                de beheerwallet op Solana uitgevoerd.
              </p>
            </div>

            {!connected && (
              <p className="nft-create-status" role="status">
                Verbind eerst je Phantom-wallet.
              </p>
            )}

            {connected && !isAuthorized && (
              <p className="nft-create-status" role="status">
                Deze wallet is niet de beheerder van de officiële collectie.
              </p>
            )}

            <button
              className="nft-create-submit"
              type="button"
              onClick={handleGenesisMetadataUpdate}
              disabled={busy || updatingMetadata || !isAuthorized}
            >
              {updatingMetadata
                ? "UPDATING GENESIS ROBOT..."
                : "UPDATE GENESIS ROBOT METADATA"}
              <span>↻</span>
            </button>

            <button
              className="nft-create-submit"
              type="submit"
              disabled={busy || updatingMetadata || !isAuthorized}
            >
              {busy
                ? "OFFICIAL NFT MINTING..."
                : updatingMetadata
                  ? "METADATA UPDATE IN PROGRESS..."
                  : "MINT OFFICIAL NFT ON DEVNET"}
              <span>✦</span>
            </button>

            {status && (
              <p className="nft-create-status" role="status">
                {status}
              </p>
            )}

            {mintAddress && (
              <div className="nft-create-status" role="status">
                <strong>Official NFT mintadres</strong>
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
                      Bekijk transactie op Solana Explorer ↗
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
                  <img src={imagePreview} alt="Official NFT artwork" />
                ) : (
                  <span>✦</span>
                )}
              </div>
              <div className="nft-create-preview-info">
                <span>SOLANA.PUMP · {rarity}</span>
                <h3>{name || "Official NFT Name"}</h3>
                <p>Official SOLANA.PUMP Collection</p>
              </div>
            </div>

            <div className="nft-create-preview-tip">
              <strong>Official collection</strong>
              <p>
                Elke officiële NFT wordt gekoppeld aan de bestaande
                SOLANA.PUMP-collectie en moet on-chain geverifieerd worden.
              </p>
            </div>
          </aside>
        </form>
      </main>
    </>
  );
}
