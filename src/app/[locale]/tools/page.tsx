import ToolsPage from '@/components/tools/ToolsPage';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'tools.meta' });
  return {
    title: t('title'),
    description: t('description'),
    // Safari's app banner offers LangQuest Next here, as on the home page.
    itunes: { appId: '6812492008' }
  };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ToolsPage />;
}
