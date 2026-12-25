// The installed app in a language other than English: its own name, direction and start page. The rest
// comes from public/site.webmanifest. The id is the one English has by default, so a browser sees one
// app and not two; which language it opens in is up to the visitor (see boot.js).
import fs from 'node:fs';
import type { APIRoute } from 'astro';
import { defaultLocale, dirOf, locales, type Locale } from '../i18n/config.ts';
import { useT } from '../i18n/server.ts';

export const getStaticPaths = () =>
  locales.filter((l) => l !== defaultLocale).map((locale) => ({ params: { locale } }));

export const GET: APIRoute = ({ params }) => {
  const locale = params['locale'] as Locale;
  const t = useT(locale);
  const body = {
    ...JSON.parse(fs.readFileSync('public/site.webmanifest', 'utf8')),
    id: import.meta.env.BASE_URL.replace(/\/?$/, '/'),
    name: t('app.name'),
    short_name: t('app.name'),
    description: t('app.description'),
    lang: locale,
    dir: dirOf(locale),
    start_url: `./${locale}/`,
  };
  return new Response(`${JSON.stringify(body, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
};
