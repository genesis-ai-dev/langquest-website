import { Link } from '@/i18n/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import styles from './NextHome.module.css';

// The menu and the footer that the home page and the tools page share.

export const SIGN_IN = 'https://app.langquest.org/signin';
export const LEGACY = 'https://legacy.langquest.org';

function Logo({ label }: { label: string }) {
  return (
    <Link className={styles.logo} href="/" aria-label={label}>
      <i aria-hidden="true" />
      LangQuest
    </Link>
  );
}

// On the home page the menu goes to parts of the same page. Every other page
// passes onHome={false}, so the same links open the home page first.
export async function SiteNav({ onHome = true }: { onHome?: boolean }) {
  const t = await getTranslations('nextHome');
  const home = onHome ? '' : `/${await getLocale()}`;
  return (
    <nav className={`${styles.wrap} ${styles.nav}`}>
      <Logo label={t('nav.home')} />
      <div className={styles.links}>
        <a className={styles.textLink} href={`${home}#how`}>
          {t('nav.how')}
        </a>
        <a className={styles.textLink} href={`${home}#team`}>
          {t('nav.teams')}
        </a>
        <Link className={styles.textLink} href="/tools">
          {t('nav.tools')}
        </Link>
        <a className={`${styles.pill} ${styles.ghost}`} href={SIGN_IN}>
          {t('nav.login')}
        </a>
        <a
          className={`${styles.pill} ${styles.white} ${styles.navGet}`}
          href={`${home}#get`}
        >
          {t('nav.getApp')}
        </a>
      </div>
    </nav>
  );
}

// Phones do not show the text links of the menu, so Tools is here too.
export async function SiteFooter() {
  const t = await getTranslations('nextHome');
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footIn}`}>
        <Logo label={t('nav.home')} />
        <nav>
          <Link href="/tools">{t('nav.tools')}</Link>
          <a href="https://next.langquest.org/privacy">{t('footer.privacy')}</a>
          <Link href="/next/delete-account">{t('footer.deleteAccount')}</Link>
          <Link href="/next/support">{t('footer.support')}</Link>
          <a href={LEGACY}>{t('footer.previous')}</a>
        </nav>
        <span>{t('footer.credit')}</span>
      </div>
    </footer>
  );
}
