import createNextIntlMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const nextIntlMiddleware = createNextIntlMiddleware(routing);

// langquest.org's home page is LangQuest Next. legacy.langquest.org is the
// same site, but its home page is the original app's (legacy-home). A
// preview shows that page with ?legacy=1, so it can be tested. Only the
// home page changes: every other path works the same at both addresses.
const LEGACY_HOST = 'legacy.langquest.org';
const LOCALE_HOME = new RegExp(`^/(${routing.locales.join('|')})/?$`);

function legacyHome(request: NextRequest): URL | null {
  const home = LOCALE_HOME.exec(request.nextUrl.pathname);
  if (!home) return null;
  const host = (request.headers.get('host') ?? '').split(':')[0];
  const asked =
    process.env.VERCEL_ENV !== 'production' &&
    request.nextUrl.searchParams.get('legacy') === '1';
  if (host !== LEGACY_HOST && !asked) return null;
  const url = request.nextUrl.clone();
  url.pathname = `/${home[1]}/legacy-home`;
  return url;
}

export default async function middleware(request: NextRequest) {
  const legacy = legacyHome(request);
  if (legacy) return NextResponse.rewrite(legacy);

  console.log('[MIDDLEWARE] Hit. Pathname:', request.nextUrl.pathname);
  console.log('[MIDDLEWARE] Full URL:', request.url);
  console.log(
    '[MIDDLEWARE] Search params:',
    request.nextUrl.searchParams.toString()
  );

  // The static pages (public/share.html and public/versifications, rewritten in next.config.ts) have no locale prefix
  if (['/share', '/versifications'].includes(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  // Special handling for auth verification routes
  if (request.nextUrl.pathname.startsWith('/api/auth/verify')) {
    console.log('[MIDDLEWARE] Auth verify route detected, passing through');
    return NextResponse.next();
  }

  const responseFromIntl = await nextIntlMiddleware(request);
  console.log(
    '[MIDDLEWARE] Response from nextIntlMiddleware for',
    request.nextUrl.pathname,
    ':',
    responseFromIntl.status,
    responseFromIntl.headers.get('location')
  );

  // If next-intl decided to redirect (e.g., for locale prefix), honor that redirect
  if (
    responseFromIntl.headers.has('location') &&
    responseFromIntl.status !== 200
  ) {
    return responseFromIntl;
  }

  // `request.nextUrl.pathname` is now the path after next-intl processing (e.g., locale stripped)
  const currentPathname = request.nextUrl.pathname;

  // Authentication & Authorization logic for /admin routes
  if (currentPathname.startsWith('/portal')) {
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

      if (!supabaseUrl || !supabaseKey) {
        console.error(
          'Supabase URL or Anon Key is not configured. Auth check for /admin will be skipped.'
        );
        // Potentially redirect to an error page or login, or allow through based on policy
        return responseFromIntl; // Proceeding with next-intl's response for now
      }

      const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        },
        global: {
          headers: { Cookie: request.headers.get('cookie') || '' }
        }
      });

      const {
        data: { session },
        error: sessionError
      } = await supabase.auth.getSession();

      if (sessionError) {
        console.error(
          'Error getting session for /admin:',
          sessionError.message
        );
        const loginUrl = new URL('/login', request.url);
        return NextResponse.redirect(loginUrl);
      }

      if (!session) {
        console.log('No session found for /admin, redirecting to login');
        const referer = request.headers.get('referer') || '';
        // Prevent redirect loop if already coming from /login
        if (new URL(referer, request.url).pathname.includes('/login')) {
          console.log(
            'Already coming from login page, not redirecting to prevent loop. Allowing current request to proceed.'
          );
          return responseFromIntl;
        }

        const loginUrl = new URL('/login', request.url);
        loginUrl.searchParams.set('redirectTo', currentPathname);
        return NextResponse.redirect(loginUrl);
      }

      console.log(
        'Session found, allowing access to /admin route:',
        currentPathname
      );
      return responseFromIntl; // Session exists, proceed with next-intl's response
    } catch (error) {
      console.error('Error in admin auth middleware:', error);
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl); // Fallback redirect to login
    }
  }

  // For non-admin paths, or if admin auth passed, return next-intl's response
  return responseFromIntl;
}

export const config = {
  matcher: ['/((?!api|static|.*\\..*|_next|supabase).*)']
};
