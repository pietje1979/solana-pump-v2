import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";

type Profile = {
  wallet_address: string;
  username: string;
  bio: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
  created_at: string;
};

type Post = {
  id: number;
  wallet_address: string;
  username: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
  content: string;
  coin_ticker: string | null;
  created_at: string;
};

type Comment = {
  id: number;
  post_id: number;
  wallet_address: string;
  username: string | null;
  avatar_url: string | null;
  avatar_preset: string | null;
  content: string;
  created_at: string;
};

type PageProps = {
  params: Promise<{ wallet: string }>;
};

function Avatar({
  url,
  preset,
  size = "large",
}: {
  url: string | null;
  preset: string | null;
  size?: "large" | "small";
}) {
  const src = url || (preset ? `/avatars/${preset}.svg` : null);
  const dimensions =
    size === "large" ? "h-24 w-24" : "h-12 w-12";

  if (!src) {
    return (
      <div
        className={`${dimensions} flex shrink-0 items-center justify-center rounded-full border-2 border-[#FFB000] bg-[#171717] text-2xl`}
      >
        👤
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Trader avatar"
      className={`${dimensions} shrink-0 rounded-full border-2 border-[#FFB000] bg-[#171717] object-cover`}
    />
  );
}

export default async function ProfilePage({ params }: PageProps) {
  const { wallet } = await params;

  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ||
    requestHeaders.get("host");

  const protocol =
    requestHeaders.get("x-forwarded-proto") || "http";

  if (!host) {
    throw new Error("Website-adres kon niet worden bepaald.");
  }

  const origin = `${protocol}://${host}`;

  const [profileResponse, postsResponse] = await Promise.all([
    fetch(
      `${origin}/api/profile?wallet_address=${encodeURIComponent(wallet)}`,
      { cache: "no-store" }
    ),
    fetch(
      `${origin}/api/community?wallet_address=${encodeURIComponent(wallet)}`,
      { cache: "no-store" }
    ),
  ]);

  if (!profileResponse.ok) {
    notFound();
  }

  const profile: Profile | null = await profileResponse.json();

  if (!profile) {
    notFound();
  }

  let posts: Post[] = [];

  if (postsResponse.ok) {
    const data = await postsResponse.json();
    posts = Array.isArray(data) ? data : [];
  }

  const postsWithActivity = await Promise.all(
    posts.map(async (post) => {
      const [likesResponse, commentsResponse] = await Promise.all([
        fetch(
          `${origin}/api/community/likes?post_id=${post.id}`,
          { cache: "no-store" }
        ),
        fetch(
          `${origin}/api/community/comments?post_id=${post.id}`,
          { cache: "no-store" }
        ),
      ]);

      let likeCount = 0;
      let comments: Comment[] = [];

      if (likesResponse.ok) {
        const likes = await likesResponse.json();
        likeCount =
          typeof likes.count === "number" ? likes.count : 0;
      }

      if (commentsResponse.ok) {
        const data = await commentsResponse.json();
        comments = Array.isArray(data) ? data : [];
      }

      return {
        ...post,
        likeCount,
        comments,
      };
    })
  );

  return (
    <main className="min-h-screen bg-[#090b10] px-4 py-10 text-white">
      <div className="mx-auto max-w-3xl">

        <Link
          href="/community"
          className="mb-8 inline-block text-sm text-[#FFB000] transition hover:text-white"
        >
          ← Terug naar Community
        </Link>

        <section className="rounded-2xl border border-[#FFB000]/30 bg-[#11141c] p-6 shadow-lg shadow-[#FFB000]/5">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">

            <Avatar
              url={profile.avatar_url}
              preset={profile.avatar_preset}
            />

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="mb-2 text-xs font-semibold tracking-[0.25em] text-[#FFB000]">
                SOLANA.PUMP TRADER
              </p>

              <h1 className="break-words text-3xl font-bold text-[#FFB000]">
                {profile.username}
              </h1>

              <p className="mt-3 whitespace-pre-wrap text-gray-300">
                {profile.bio ||
                  "Deze trader heeft nog geen biografie toegevoegd."}
              </p>

              <p className="mt-4 break-all text-xs text-gray-500">
                Wallet: {profile.wallet_address}
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Trader sinds{" "}
                {new Date(profile.created_at).toLocaleDateString("nl-NL")}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-[#FFB000]">
              Community-berichten
            </h2>

            <span className="text-sm text-gray-500">
              {postsWithActivity.length} berichten
            </span>
          </div>

          {postsWithActivity.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#11141c] p-6 text-center text-gray-400">
              Deze trader heeft nog geen Community-berichten geplaatst.
            </div>
          ) : (
            <div className="space-y-4">
              {postsWithActivity.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl border border-white/10 bg-[#11141c] p-5 transition hover:border-[#FFB000]/40"
                >
                  <div className="mb-4 flex items-center gap-3">
                    <Avatar
                      url={post.avatar_url}
                      preset={post.avatar_preset}
                      size="small"
                    />

                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {post.username || profile.username}
                      </p>

                      <p className="text-xs text-gray-500">
                        {new Date(post.created_at).toLocaleString("nl-NL")}
                      </p>
                    </div>
                  </div>

                  {post.coin_ticker && (
                    <p className="mb-3 inline-block rounded-full border border-[#FFB000]/40 px-3 py-1 text-sm font-bold text-[#FFB000]">
                      ${post.coin_ticker}
                    </p>
                  )}

                  <p className="whitespace-pre-wrap break-words leading-relaxed text-gray-200">
                    {post.content}
                  </p>

                  <div className="mt-5 border-t border-white/10 pt-4">
                    <p className="text-sm font-semibold text-[#FFB000]">
                      ♥ {post.likeCount} likes
                    </p>

                    <div className="mt-4">
                      <h3 className="mb-3 text-sm font-semibold text-gray-300">
                        Reacties ({post.comments.length})
                      </h3>

                      {post.comments.length === 0 ? (
                        <p className="text-sm text-gray-500">
                          Nog geen reacties.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {post.comments.map((comment) => (
                            <div
                              key={comment.id}
                              className="flex gap-3 rounded-lg bg-[#090b10] p-3"
                            >
                              <Link
                                href={`/profile/${encodeURIComponent(comment.wallet_address)}`}
                              >
                                <Avatar
                                  url={comment.avatar_url}
                                  preset={comment.avatar_preset}
                                  size="small"
                                />
                              </Link>

                              <div className="min-w-0 flex-1">
                                <div className="mb-1 flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/profile/${encodeURIComponent(comment.wallet_address)}`}
                                    className="font-semibold text-[#FFB000] hover:text-white"
                                  >
                                    {comment.username || "Trader"}
                                  </Link>

                                  <span className="text-xs text-gray-500">
                                    {new Date(comment.created_at).toLocaleString("nl-NL")}
                                  </span>
                                </div>

                                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">
                                  {comment.content}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="mt-10 text-center">
          <Link
            href="/community"
            className="inline-block rounded-xl border border-[#FFB000]/50 px-6 py-3 font-semibold text-[#FFB000] transition hover:bg-[#FFB000] hover:text-black"
          >
            Terug naar Community
          </Link>
        </div>

      </div>
    </main>
  );
}
