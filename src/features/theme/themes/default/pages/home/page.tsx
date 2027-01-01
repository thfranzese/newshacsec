import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useViewCounts } from "@/features/pageview/queries";
import type { HomePageProps } from "@/features/theme/contract/pages";
import { PostItem } from "@/features/theme/themes/default/components/post-item";
import { m } from "@/paraglide/messages";

export function HomePage({ posts, pinnedPosts }: HomePageProps) {

  const displayPosts = useMemo(() => {
    const pinned = (pinnedPosts ?? []).map((p) => ({ ...p, isPinned: true }));
    const regular = posts.map((p) => ({ ...p, isPinned: false }));
    const seen = new Set<number>();
    const merged = [];
    for (const p of [...pinned, ...regular]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        merged.push(p);
      }
    }
    return merged;
  }, [posts, pinnedPosts]);

  const allSlugs = useMemo(
    () => displayPosts.map((p) => p.slug),
    [displayPosts],
  );
  const { data: viewCounts, isPending: isPendingViewCounts } =
    useViewCounts(allSlugs);

  return (
    <div className="flex flex-col w-full max-w-3xl mx-auto px-6 md:px-0 pt-8 pb-12 md:pt-12 md:pb-16">
      {/* Editorial index */}
      <section aria-labelledby="latest-posts" className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-border pb-5">
          <h1 id="latest-posts" className="text-3xl md:text-4xl font-serif font-medium tracking-tight">
          {m.home_latest_posts()}
        </h1>
          <Link to="/posts" className="text-xs font-medium tracking-wide text-muted-foreground hover:text-foreground transition-colors">{m.home_view_all_posts()} <span aria-hidden="true">↗</span></Link>
        </div>

        <div>
          {displayPosts.length === 0 && <p className="py-10 text-sm text-muted-foreground">{m.posts_no_posts()}</p>}
          {displayPosts.map((post) => (
            <PostItem
              key={post.id}
              post={post}
              pinned={post.isPinned}
              views={viewCounts?.[post.slug]}
              isLoadingViews={isPendingViewCounts}
            />
          ))}
        </div>

      </section>
    </div>
  );
}
