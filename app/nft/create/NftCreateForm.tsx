
"use client";

import { useState } from "react";

export default function NftCreateForm() {
  const [imagePreview, setImagePreview] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [collection, setCollection] = useState("");
  const [category, setCategory] = useState("Art");
  const [rarity, setRarity] = useState("Common");
  const [status, setStatus] = useState("");

  function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setStatus("Selecteer een geldig afbeeldingsbestand.");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setImagePreview(String(reader.result));
      setStatus("");
    };

    reader.readAsDataURL(file);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(
      "Je NFT is voorbereid als demo. Uploaden en minten op Solana volgen later."
    );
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
                <small>PNG, JPG, GIF or WEBP</small>
              </>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              onChange={handleImage}
            />
          </label>

          <div className="nft-create-section-heading">
            <span>02</span>
            <div>
              <h2> NFT Details</h2>
              <p>Give your collectible its own identity.</p>
            </div>
          </div>

          <label className="nft-field">
            <span>NFT Name</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Cosmic Guardian"
              maxLength={50}
              required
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
            />
            <small>{description.length}/1000 characters</small>
          </label>

          <div className="nft-create-fields">
            <label className="nft-field">
              <span>Category</span>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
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
            />
          </label>

          <div className="nft-create-note">
            <strong>✦ Your own collection</strong>
            <p>
              This form is for community-created NFTs. The official
              SOLANA.PUMP collection is managed separately.
            </p>
          </div>

          <button className="nft-create-submit" type="submit">
            PREPARE NFT <span>✦</span>
          </button>

          {status && (
            <p className="nft-create-status" role="status">
              {status}
            </p>
          )}

          <p className="nft-create-disclaimer">
            Demo mode — uploading, minting and publishing on Solana
            are not active yet.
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
