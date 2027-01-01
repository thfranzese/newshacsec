import { m } from "@/paraglide/messages";
import { Globe, Instagram, Mail, Rss } from "lucide-react";
import { XIcon } from "@/components/common/brand-icon";

function ThreadsIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z"/></svg>;
}

const links = [
  { href: "https://hacsec.com", label: "HACSEC website", icon: <Globe size={19} strokeWidth={1.5} /> },
  { href: "mailto:talk@hacsec.com", label: "Email", icon: <Mail size={19} strokeWidth={1.5} /> },
  { href: "/rss.xml", label: "RSS", icon: <Rss size={19} strokeWidth={1.5} /> },
  { href: "https://x.com/hacsecdotcom", label: "X", icon: <XIcon size={19} /> },
  { href: "https://www.instagram.com/hacseccom", label: "Instagram", icon: <Instagram size={19} strokeWidth={1.5} /> },
  { href: "https://www.threads.com/@hacseccom", label: "Threads", icon: <ThreadsIcon /> },
];

export function HacsecFooter() {
  return (
    <footer className="mt-20 border-t border-border/40 px-6 py-10 text-muted-foreground">
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 md:flex-row md:justify-between">
        <div className="space-y-1 text-center text-[11px] leading-relaxed md:text-left">
          <p><a href="https://hacsec.com" className="font-medium hover:underline">HACSEC</a> · CNPJ 21.758.793/0001-82</p>
          <a href="https://hacsec.com/en/company/" className="hover:underline">{m.hacsec_about()}</a>
          <p>© 2026 HACSEC · All rights reserved.</p>
        </div>
        <nav aria-label={m.hacsec_social()} className="flex flex-wrap items-center justify-center gap-2">
          {links.map(({href,label,icon}) => (
            <a key={label} href={href} aria-label={label} title={label}
              target={href.startsWith("https:") ? "_blank" : undefined}
              rel={href.startsWith("https:") ? "noopener noreferrer" : undefined}
              className="flex h-10 w-10 items-center justify-center rounded-sm transition-colors hover:text-[#D93700] focus-visible:outline-2 focus-visible:outline-offset-2">
              {icon}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
