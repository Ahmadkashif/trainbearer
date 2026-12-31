import Link from "next/link";
import type { ReactNode } from "react";

const links = <><Link href="/how-it-works">How it works</Link><Link href="/pricing">Pricing</Link><Link href="/help">Help</Link><Link href="/sign-in">Sign in</Link></>;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a href="#main" className="skip">Skip to content</a>
      <header className="site-head">
        <Link href="/" className="logo"><img src="/logo.svg" alt="Trainbearer, home" width="170" height="36" /></Link>
        <nav aria-label="Main">{links}</nav>
        <details className="site-menu"><summary>Menu</summary><nav aria-label="Main">{links}</nav></details>
      </header>
      <main id="main">{children}</main>
      <footer className="site-foot">
        <img src="/logo-white.svg" alt="Trainbearer" width="170" height="36" />
        <nav aria-label="More"><Link href="/method">How we work out the times</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
      </footer>
    </div>
  );
}
