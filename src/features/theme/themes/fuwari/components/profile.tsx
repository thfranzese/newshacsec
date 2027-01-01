import { Link, useRouteContext } from "@tanstack/react-router";
import { m } from "@/paraglide/messages";

export function Profile() {
  const { siteConfig } = useRouteContext({ from: "__root__" });

  return (
    <div className="fuwari-card-base p-4">
      <Link
        to="/"
        className="group block relative mx-auto mb-3 max-w-48 lg:max-w-none overflow-hidden rounded-xl active:scale-95"
        aria-label={m.profile_avatar_label()}
      >
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/0 group-hover:bg-black/30 group-active:bg-black/50 transition-colors pointer-events-none" />
        <img
          src={siteConfig.theme.fuwari.avatar}
          alt=""
          className="w-full h-auto aspect-square object-cover"
        />
      </Link>
      <div className="px-2 text-center">
        <div className="font-bold text-xl fuwari-text-90 mb-1">
          {siteConfig.author}
        </div>
        <div
          className="h-1 w-5 rounded-full mx-auto mb-2"
          style={{ backgroundColor: "var(--fuwari-primary)" }}
        />
        <div className="fuwari-text-50 text-sm mb-2.5">
          {siteConfig.description}
        </div>
      </div>
    </div>
  );
}
