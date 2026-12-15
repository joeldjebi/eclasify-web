import Link from "next/link";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import styles from "./Site.module.css";

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Logo />
        <nav className={styles.headerNav} aria-label="Sections">
          <Link href="/#pourquoi">Pourquoi Eclesify</Link>
          <Link href="/#eglises">Pour les églises</Link>
          <Link href="/#communaute">Ils y sont déjà</Link>
          <Link href="/#faq">Questions</Link>
        </nav>
        <div className={styles.headerActions}>
          <ThemeToggle />
          <Link href="/accueil" className="btn btn-primary btn-sm">
            Écouter sur le web
          </Link>
        </div>
      </div>
    </header>
  );
}
