import "./community.css";
import SiteHeader from "../components/SiteHeader";
import CommunityFeed from "./CommunityFeed";

export default function CommunityPage() {
  return (
    <main className="min-h-screen bg-[#090b10] text-white">
      <SiteHeader />

      <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
        <section className="mb-10">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.25em] text-[#FFB000]">
            SOLANA.PUMP SOCIAL
          </p>

          <h1 className="text-4xl font-black text-[#FFB000] sm:text-5xl">
            Community
          </h1>

          <p className="mt-4 max-w-2xl text-gray-300">
            Ontmoet andere traders, ontdek projecten en deel jouw ideeën.
            Samen bouwen we aan de SOLANA.PUMP-community.
          </p>

          <div className="mt-5 inline-flex rounded-full border border-[#FFB000]/30 bg-[#FFB000]/10 px-4 py-2 text-xs font-bold text-[#FFB000]">
            COMMUNITY HUB
          </div>
        </section>

        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          <section>
            <CommunityFeed />
          </section>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-[#FFB000]/30 bg-[#11151d] p-5">
              <h2 className="mb-4 text-lg font-bold text-[#FFB000]">
                Community regels
              </h2>

              <ul className="space-y-3 text-sm leading-6 text-gray-300">
                <li>01 · Respecteer andere traders.</li>
                <li>02 · Deel eerlijke en duidelijke informatie.</li>
                <li>03 · Geen spam of misleidende promoties.</li>
                <li>04 · Wees voorzichtig met investeringsclaims.</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#303744] bg-[#11151d] p-5">
              <h2 className="mb-3 text-lg font-bold text-[#FFB000]">
                Community functies
              </h2>

              <ul className="space-y-3 text-sm text-gray-300">
                <li>✓ Traderprofielen</li>
                <li>✓ Likes en reacties</li>
                <li>✓ Nieuwste en populaire berichten</li>
                <li>✓ Wallet-verificatie</li>
                <li>✓ Tradernotificaties</li>
                <li>✦ Coins koppelen aan berichten</li>
                <li>✦ Afbeeldingen delen</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
