import { MetadataRoute } from 'next';
import { getCategories, getProducts } from '@/lib/api';
import { catalogListingPath } from '@/lib/catalog-seo.mjs';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://storepcshop.uz';
  
  const staticPages = [
    '',
    '/catalog',
    '/about',
    '/contacts',
    '/configurator',
    '/faq',
  ].map(route => {
    const url = `${baseUrl}${route}`;
    return {
      url,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: route === '' ? 1.0 : 0.8,
      alternates: {
        languages: {
          'ru-RU': `${url}?lang=ru`,
          'uz-UZ': `${url}?lang=uz`,
        }
      }
    };
  });

  const cities = ['tashkent', 'samarkand', 'bukhara', 'andijan', 'namangan', 'fergana', 'nukus', 'uzbekistan'];
  const categories = [
    'ready-pc', 'igrovye-pk', 'gaming-pc',
    'processors', 'protsessory',
    'videocards', 'videokarty',
    'motherboards', 'materinskie-platy',
    'ram', 'operativnaya-pamyat',
    'ssd',
    'monitors', 'monitory',
    'keyboards', 'klaviatury'
  ];
  
  const cityCategoryPages = [];
  for (const city of cities) {
    for (const category of categories) {
      const url = `${baseUrl}/${city}/${category}`;
      cityCategoryPages.push({
        url,
        lastModified: new Date(),
        changeFrequency: 'weekly' as const,
        priority: 0.6,
        alternates: {
          languages: {
            'ru-RU': `${url}?lang=ru`,
            'uz-UZ': `${url}?lang=uz`,
          }
        }
      });
    }
  }

  try {
    const [products, catalogCategories] = await Promise.all([getProducts(), getCategories()]);
    const crmPages: MetadataRoute.Sitemap = [
      ...catalogCategories.map(item => ({ item, type: 'category' as const })),
      ...products.map(item => ({ item, type: 'product' as const })),
    ].filter(({ item, type }) => item.slug?.startsWith(`crm-${type}-`)).flatMap(({ item, type }) => {
      const russian = baseUrl + catalogListingPath(type, item.slug, 'ru');
      const uzbek = baseUrl + catalogListingPath(type, item.slug, 'uz');
      return [{ url: russian }, ...(item.name_uz !== item.name_ru || item.description_uz !== item.description_ru
        ? [{ url: uzbek }] : [])];
    });
    const productPages = [];

    for (const product of (products || [])) {
      if (product.slug) {
        // Base product page
        const baseUrlForProduct = `${baseUrl}/product?slug=${product.slug}`;
        if (!product.slug.startsWith('crm-product-')) productPages.push({
          url: baseUrlForProduct,
          lastModified: product.created_at ? new Date(product.created_at) : new Date(),
          changeFrequency: 'weekly' as const,
          priority: 0.7,
          alternates: {
            languages: {
              'ru-RU': `${baseUrlForProduct}&lang=ru`,
              'uz-UZ': `${baseUrlForProduct}&lang=uz`,
            }
          }
        });

        // City specific product pages
        for (const city of cities) {
          const cityProductUrl = `${baseUrl}/${city}/${product.slug}`;
          productPages.push({
            url: cityProductUrl,
            lastModified: product.created_at ? new Date(product.created_at) : new Date(),
            changeFrequency: 'weekly' as const,
            priority: 0.6,
            alternates: {
              languages: {
                'ru-RU': `${cityProductUrl}?lang=ru`,
                'uz-UZ': `${cityProductUrl}?lang=uz`,
              }
            }
          });
        }
      }
    }

    return [...staticPages, ...crmPages, ...productPages, ...cityCategoryPages];
  } catch (error) {
    console.error('Error generating dynamic sitemap:', error);
    return [...staticPages, ...cityCategoryPages];
  }
}
