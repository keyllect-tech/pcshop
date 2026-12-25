/** @typedef {{ name_ru: string, name_uz: string, description_ru?: string, description_uz?: string, seo_title_ru?: string, seo_title_uz?: string, seo_description_ru?: string, seo_description_uz?: string }} LocalizedListing */

/** @param {LocalizedListing} listing @param {'ru' | 'uz'} language */
export function catalogMetadata(listing, language) {
  const name = (language === 'uz' ? listing.name_uz : listing.name_ru) || listing.name_ru;
  const description = language === 'uz' ? listing.description_uz : listing.description_ru;
  return {
    title: listing[`seo_title_${language}`] || `${name} | StorePCShop`,
    description: (listing[`seo_description_${language}`] || description || name).replace(/\s+/g, ' ').trim().slice(0, 320),
  };
}

/** @param {'product' | 'category'} type @param {string} slug @param {'ru' | 'uz'} language */
export function catalogListingPath(type, slug, language) {
  return type === 'product'
    ? `/product?slug=${encodeURIComponent(slug)}&lang=${language}`
    : `/catalog?category=${encodeURIComponent(slug)}&lang=${language}`;
}

const site = 'https://storepcshop.uz';
const defaultCatalog = 'https://wandering-elsi-dus-28ce7dfb.apps.mistral.run/api/v1/storefront/catalog/';
const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = text => text.replace(/[&<>"']/g, character => escaped[character]);

export default {
  fetch(request, env) {
    const next = () => env.ASSETS.fetch(request);
    const pathname = new URL(request.url).pathname.replace(/\/$/, '');
    if (request.method !== 'GET' || !['/product', '/catalog'].includes(pathname)) return next();
    return renderListingMetadata({ request, env, next });
  },
};

async function renderListingMetadata({ request, env, next }) {
  const url = new URL(request.url);
  if (request.headers.get('RSC') === '1' || url.searchParams.has('_rsc')) return next();
  const isProduct = url.pathname.replace(/\/$/, '') === '/product';
  const type = isProduct ? 'product' : 'category';
  const slug = url.searchParams.get(isProduct ? 'slug' : 'category');
  const id = slug?.match(new RegExp(`^crm-${type}-([1-9][0-9]{0,18})$`))?.[1];
  if (!id) return next();

  const [page, listing] = await Promise.all([
    next(),
    lookupListing(env.CRM_CATALOG_URL || defaultCatalog, isProduct, id),
  ]);
  if (!page.ok || !page.headers.get('content-type')?.includes('text/html') || listing === undefined) return page;
  if (!listing) return new Response(page.body, { status: 404, headers: page.headers });

  const language = url.searchParams.get('lang') === 'uz' ? 'uz' : 'ru';
  const metadata = catalogMetadata({
    ...listing,
    name_ru: listing.name,
    description_ru: isProduct ? listing.description : listing.description_ru,
  }, language);
  const localized = lang => site + catalogListingPath(type, slug, lang);
  const canonical = localized(language);
  const alternates = listing.name_uz || listing.description_uz
    ? ['ru', 'uz'].map(lang => `<link rel="alternate" hreflang="${lang}" href="${escapeHtml(localized(lang))}">`).join('')
    : '';
  const tags = [
    `<title>${escapeHtml(metadata.title)}</title>`,
    `<meta name="description" content="${escapeHtml(metadata.description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    `<meta property="og:title" content="${escapeHtml(metadata.title)}">`,
    `<meta property="og:description" content="${escapeHtml(metadata.description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    alternates,
  ].join('');
  const headers = new Headers(page.headers);
  headers.delete('etag');
  headers.delete('content-length');
  headers.delete('last-modified');
  headers.set('Cache-Control', 'no-store');
  return new HTMLRewriter()
    .on('html', { element: element => element.setAttribute('lang', language) })
    .on('head title, head meta[name="description"], head link[rel="canonical"], head link[hreflang], head meta[property="og:title"], head meta[property="og:description"], head meta[property="og:url"]',
      { element: element => element.remove() })
    .on('head', { element: element => element.append(tags, { html: true }) })
    .transform(new Response(page.body, { status: page.status, headers }));
}

async function lookupListing(catalogUrl, isProduct, id) {
  try {
    const endpoint = isProduct ? new URL(catalogUrl) : new URL('../categories/', catalogUrl);
    endpoint.searchParams.set('id', id);
    const result = await fetch(endpoint, { signal: AbortSignal.timeout(4000) });
    if (!result.ok) return undefined;
    const data = await result.json();
    return data.results.find(row => String(row.id) === id) ?? null;
  } catch {
    return undefined;
  }
}
