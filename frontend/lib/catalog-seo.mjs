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
