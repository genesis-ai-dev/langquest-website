import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import '@/lib/env';

const nextConfig: NextConfig = {
  /** We already do linting and typechecking as separate tasks in CI */
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  async redirects() {
    return [
      // The LangQuest Next privacy policy now lives on its own site. The app
      // and its store listings still link to /en/next/privacy, so keep this.
      {
        source: '/:locale?/next/privacy',
        destination: 'https://next.langquest.org/privacy',
        permanent: true
      },
      // The public roadmap is a page of the LangQuest Next app. Not permanent:
      // browsers keep a permanent redirect, and the page may move here one day.
      {
        source: '/:locale?/roadmap',
        destination: 'https://app.langquest.org/roadmap',
        permanent: false
      },
      // The language explorer is a page of the LangQuest Next app too
      {
        source: '/:locale?/languages',
        destination: 'https://app.langquest.org/languages',
        permanent: false
      },
      // This page has one address, with no language in it
      {
        source: '/:locale/versifications',
        destination: '/versifications',
        permanent: false
      }
    ];
  },
  async rewrites() {
    return [
      // The share page from the 2026 film's QR code: a static page in public/share.html
      { source: '/share', destination: '/share.html' },
      // How all Bibles number their verses: a static page in public/versifications
      { source: '/versifications', destination: '/versifications/index.html' },
      {
        source: '/supabase/:project/:path*',
        destination: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/:path*`
      }
    ];
  }
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
