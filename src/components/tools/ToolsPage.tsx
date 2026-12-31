import { dmSans, instrumentSerif, manrope } from '@/components/next-home/fonts';
import home from '@/components/next-home/NextHome.module.css';
import { SiteFooter, SiteNav } from '@/components/next-home/SiteFrame';
import { getTranslations } from 'next-intl/server';
import Image from 'next/image';
import styles from './ToolsPage.module.css';

// langquest.org/tools: one card for each public tool. To add a tool, add a
// line here, its words under "tools" in messages/, and a picture (8:5) of
// the tool in public/tools.
const TOOLS = [
  {
    key: 'languages',
    href: 'https://app.langquest.org/languages',
    picture: '/tools/language-explorer.webp'
  },
  {
    key: 'versifications',
    href: '/versifications',
    picture: '/tools/versification-explorer.webp'
  }
] as const;

export default async function ToolsPage() {
  const t = await getTranslations('tools');

  return (
    <div
      className={`${home.page} ${styles.page} ${manrope.variable} ${dmSans.variable} ${instrumentSerif.variable}`}
    >
      <header className={styles.top}>
        <SiteNav onHome={false} />
        <div className={`${home.wrap} ${styles.intro}`}>
          <h1 className={styles.title}>{t('title')}</h1>
          <p className={home.lede}>{t('lede')}</p>
        </div>
      </header>

      <main className={`${home.wrap} ${styles.cards}`}>
        {TOOLS.map(({ key, href, picture }) => (
          // Not the Link of i18n/navigation: neither address has a language in it
          <a key={key} className={styles.card} href={href}>
            <Image
              src={picture}
              alt={t(`${key}.alt`)}
              width={992}
              height={620}
              sizes="(max-width: 900px) 100vw, 610px"
              priority
            />
            <div className={styles.words}>
              <h2 className={styles.name}>{t(`${key}.title`)}</h2>
              <p>{t(`${key}.text`)}</p>
              <span className={styles.open} aria-hidden="true">
                {t('open')}
              </span>
            </div>
          </a>
        ))}
      </main>

      <SiteFooter />
    </div>
  );
}
