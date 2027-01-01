import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

export function HomePageSkeleton() {
  return (
    <div className="flex w-full max-w-3xl mx-auto flex-col px-6 md:px-0 pt-8 pb-12 md:pt-12 md:pb-16" aria-busy="true">
      <section className="space-y-5" aria-label={m.posts_loading()}>
        <div className="flex items-baseline justify-between gap-4 border-b border-border pb-5">
          <h1 className="text-3xl md:text-4xl font-serif font-medium tracking-tight">{m.home_latest_posts()}</h1>
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="divide-y divide-border/40">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-3 py-6 md:py-8">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-8 w-4/5" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
