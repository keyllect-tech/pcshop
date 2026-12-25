import { categoryBranch, crmCatalogUrl, getCrmCatalog } from './crm-api';

let rawBaseUrl = process.env.NEXT_PUBLIC_API_URL || 'https://relative-tyne-dus-23fc21cf.koyeb.app/api';

if (rawBaseUrl.endsWith('/')) {
  rawBaseUrl = rawBaseUrl.slice(0, -1);
}

if (!rawBaseUrl.endsWith('/api')) {
  rawBaseUrl = `${rawBaseUrl}/api`;
}

if (typeof window !== 'undefined') {
  console.log("[PcShop API] Initialized with BASE_URL:", rawBaseUrl);
}

export const BASE_URL = rawBaseUrl;

export interface ListingSeo {
  seo_title_ru?: string;
  seo_title_uz?: string;
  seo_description_ru?: string;
  seo_description_uz?: string;
}

export interface Category extends ListingSeo {
  id: number;
  parent?: number | null;
  photo_url?: string | null;
  name_ru: string;
  name_uz: string;
  slug: string;
  description_ru?: string;
  description_uz?: string;
}

export interface Product extends ListingSeo {
  id: number;
  category_id: number;
  category_slug?: string;
  name_ru: string;
  name_uz: string;
  slug: string;
  description_ru: string;
  description_uz: string;
  price: number;
  currency?: 'UZS' | 'USD';
  old_price: number | null;
  stock: number;
  specs: Record<string, string>;
  characteristics?: { id: number; name_ru: string; name_uz: string; value_ru: string; value_uz: string }[];
  images: string[];
  images_detail?: { url: string; color_name: string | null; color_code: string | null }[];
  is_featured: boolean;
  is_new: boolean;
  is_weekly_offer: boolean;
  warranty_months: number;
  brand: string;
  created_at: string;
}

export interface Review {
  id: number;
  author_name: string;
  rating: number;
  text: string;
  created_at: string;
}

let fsModule: any = null;
let pathModule: any = null;
let CACHE_DIR = '';

if (typeof window === 'undefined') {
  try {
    fsModule = require('fs');
    pathModule = require('path');
    CACHE_DIR = pathModule.join(process.cwd(), 'api-cache');
  } catch (e) {
    // Ignore error
  }
}

function readFromFileCache(key: string): any {
  if (typeof window !== 'undefined' || !fsModule || !pathModule || !CACHE_DIR) return null;
  try {
    const filePath = pathModule.join(CACHE_DIR, `${key}-cache.json`);
    if (fsModule.existsSync(filePath)) {
      const data = fsModule.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    // Ignore cache read errors
  }
  return null;
}

function writeToFileCache(key: string, data: any) {
  if (typeof window !== 'undefined' || !fsModule || !pathModule || !CACHE_DIR) return;
  try {
    if (!fsModule.existsSync(CACHE_DIR)) {
      fsModule.mkdirSync(CACHE_DIR, { recursive: true });
    }
    const filePath = pathModule.join(CACHE_DIR, `${key}-cache.json`);
    fsModule.writeFileSync(filePath, JSON.stringify(data), 'utf8');
  } catch (e) {
    // Ignore cache write errors
  }
}

let cachedCategories: Category[] | null = null;
let categoriesCacheTime = 0;

let cachedProducts: Product[] | null = null;
let productsCacheTime = 0;

let cachedReviews: any[] | null = null;
let hasFetchedReviews = false;

const CACHE_DURATION_MS = 2 * 60 * 1000; // 2 minutes cache duration

// Background fetch helpers to avoid blocking UI
async function fetchCategoriesInBackground() {
  try {
    const res = await fetch(`${BASE_URL}/categories/`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    cachedCategories = data.map((cat: any) => ({
      id: Number(cat.id),
      name_ru: cat.name_ru,
      name_uz: cat.name_uz,
      slug: cat.slug || '',
      description_ru: cat.description_ru,
      description_uz: cat.description_uz,
    }));
    categoriesCacheTime = Date.now();
  } catch (err) {
    console.error('Background categories fetch failed:', err);
  }
}

async function fetchProductsInBackground() {
  try {
    const res = await fetch(`${BASE_URL}/products/`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    cachedProducts = parseProductsData(data);
    productsCacheTime = Date.now();
  } catch (err) {
    console.error('Background products fetch failed:', err);
  }
}

// Dynamically derived from BASE_URL so it always points to the correct backend
export const BACKEND_MEDIA_ORIGIN = BASE_URL.replace(/\/api$/, '');

export function getCategoryFallbackImage(categorySlug?: string, productName?: string): string {
  const slug = (categorySlug || '').toLowerCase();
  const name = (productName || '').toLowerCase();

  if (slug.includes('korpusny') || name.includes('korpusny') || name.includes('fan') || name.includes('ventilyator') || name.includes('uni fan')) {
    return '/media/categories/korpusnye-ventilyatory.jpg';
  }
  if (slug.includes('korpus') || slug.includes('case') || name.includes('case') || name.includes('lian li o11') || name.includes('o11 vision') || name.includes('o11d') || name.includes('lancool') || name.includes('cougar airface') || name.includes('geometric future') || name.includes('jonsbo') || name.includes('hyte') || name.includes('nzxt')) {
    return '/media/categories/korpusa.jpg';
  }
  if (slug.includes('monitor') || name.includes('monitor') || name.includes('ultragear') || name.includes('zowie xl') || name.includes('27gx') || name.includes('benq zowie')) {
    return '/media/categories/monitory.jpg';
  }
  if (slug.includes('process') || name.includes('ryzen') || name.includes('intel') || name.includes('core i') || name.includes('processor')) {
    return '/media/categories/processory.jpg';
  }
  if (slug.includes('video') || name.includes('rtx') || name.includes('geforce') || name.includes('radeon') || name.includes('videocard')) {
    return '/media/categories/videokarty.jpg';
  }
  if (slug.includes('klaviat') || slug.includes('keyboard') || name.includes('keyboard') || name.includes('aula') || name.includes('akko') || name.includes('mechanical')) {
    return '/media/categories/klaviatury.jpg';
  }
  if (slug.includes('myshk') || slug.includes('mouse') || name.includes('mouse') || name.includes('atk blazing') || name.includes('superlight') || name.includes('zowie za')) {
    return '/media/categories/myshki.jpg';
  }
  if (slug.includes('naushn') || slug.includes('headset') || name.includes('headset') || name.includes('blackshark') || name.includes('hyperx') || name.includes('epos')) {
    return '/media/categories/naushniki.jpg';
  }
  if (slug.includes('plat') || name.includes('b850') || name.includes('b650') || name.includes('z790') || name.includes('x870') || name.includes('motherboard')) {
    return '/media/categories/platy.jpg';
  }
  if (slug.includes('bloki') || name.includes('power supply') || name.includes('1000w') || name.includes('850w') || name.includes('gold')) {
    return '/media/categories/bloki-pitanie.jpg';
  }
  if (slug.includes('ssd') || name.includes('nvme') || name.includes('990 pro') || name.includes('kingston')) {
    return '/media/categories/ssd.jpg';
  }
  if (slug.includes('ohlazhd') || name.includes('cooler') || name.includes('liquid') || name.includes('freezer') || name.includes('icue')) {
    return '/media/categories/ohlazhdenie.jpg';
  }
  if (slug.includes('noutbuk') || name.includes('laptop') || name.includes('vivobook') || name.includes('rog strix g16')) {
    return '/media/categories/noutbuki.jpg';
  }
  if (slug.includes('stol') || name.includes('desk') || name.includes('table')) {
    return '/media/categories/stoly.jpg';
  }
  if (slug.includes('kresl') || name.includes('chair') || name.includes('armor') || name.includes('kaiser')) {
    return '/media/categories/kresla.jpg';
  }
  return '/media/categories/ready-pc.jpg';
}

export const getImageUrl = (url?: string | null, categorySlug?: string, productName?: string): string => {
  if (!url || url === 'null' || url === '' || url === 'undefined') {
    return getCategoryFallbackImage(categorySlug, productName);
  }
  
  if (url.startsWith('http://') || url.startsWith('https://')) {
    // Force all media URLs from any backend (local or old koyeb) to use the active BACKEND_MEDIA_ORIGIN
    if (url.includes('/media/')) {
      const mediaPath = url.substring(url.indexOf('/media/'));
      return `${BACKEND_MEDIA_ORIGIN}${mediaPath}`;
    }
    return url;
  }

  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${BACKEND_MEDIA_ORIGIN}${cleanPath}`;
};

function parseProductsData(data: any[]): Product[] {
  return data.map((p: any) => {
    const specs: Record<string, string> = {};
    if (p.characteristics && Array.isArray(p.characteristics)) {
      p.characteristics.forEach((char: any) => {
        specs[char.name_ru] = char.value_ru;
      });
    }

    const catSlug = typeof p.category === 'object' && p.category !== null ? p.category.slug : (p.category_slug || '');
    const catId = typeof p.category === 'object' && p.category !== null ? p.category.id : (typeof p.category === 'number' ? p.category : (p.category_id || 0));
    const nameRu = p.name_ru || p.name || '';
    const nameUz = p.name_uz || p.name || nameRu;

    let rawImages = p.images && Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    rawImages = rawImages.filter((img: string) => img && img !== 'null' && img !== 'undefined' && String(img).trim().length > 0);
    if (rawImages.length === 0) {
      rawImages = [getCategoryFallbackImage(catSlug, nameRu)];
    }
    const images = rawImages.map((img: string) => getImageUrl(img, catSlug, nameRu));
    
    const images_detail = (p.images_detail || []).map((img: any) => ({
      ...img,
      url: getImageUrl(img.url, catSlug, nameRu)
    }));

    const descRu = p.description_ru || p.description || p.details || '';
    const descUz = p.description_uz || p.description || p.details || descRu;

    return {
      id: p.id,
      category_id: catId,
      category_slug: catSlug,
      name_ru: nameRu,
      name_uz: nameUz,
      slug: p.slug || '',
      description_ru: descRu,
      description_uz: descUz,
      price: Number(p.price),
      price_usd: p.price_usd ? Number(p.price_usd) : null,
      old_price: p.old_price ? Number(p.old_price) : null,
      stock: p.stock || 0,
      specs,
      characteristics: p.characteristics || [],
      images,
      images_detail,
      is_featured: p.is_featured ?? false,
      is_new: p.is_new ?? false,
      is_weekly_offer: p.is_weekly_offer ?? false,
      warranty_months: p.warranty_months || 12,
      brand: p.brand || '',
      created_at: p.created_at || '',
    };
  });
}

export async function getCategories(): Promise<Category[]> {
  if (crmCatalogUrl) return (await getCrmCatalog()).categories;

  const isServer = typeof window === 'undefined';
  const now = Date.now();

  const fallbacks = [
    { id: 1, name_ru: 'Готовые ПК', name_uz: 'Tayyor PK', slug: 'ready-pc' },
    { id: 2, name_ru: 'Процессоры', name_uz: 'Protsessorlar', slug: 'processors' },
    { id: 3, name_ru: 'Видеокарты', name_uz: 'Videokartalar', slug: 'videocards' },
    { id: 4, name_ru: 'Материнские платы', name_uz: 'Platalar', slug: 'motherboards' },
    { id: 5, name_ru: 'Оперативная память', name_uz: 'Operativ xotira', slug: 'ram' },
    { id: 6, name_ru: 'SSD', name_uz: 'SSD', slug: 'ssd' },
    { id: 7, name_ru: 'Мониторы', name_uz: 'Monitorlar', slug: 'monitors' },
    { id: 8, name_ru: 'Клавиатуры', name_uz: 'Klaviaturalar', slug: 'keyboards' },
  ];

  // If cache is fresh OR we are on the server (which only fetches once during build time)
  if (cachedCategories && (isServer || (now - categoriesCacheTime < CACHE_DURATION_MS))) {
    return cachedCategories;
  }

  // Server-side / Build-time file cache check
  if (isServer) {
    const fileCached = readFromFileCache('categories');
    if (fileCached) {
      cachedCategories = fileCached;
      categoriesCacheTime = Date.now();
      return fileCached;
    }
  }

  // If cache expired on client, revalidate in background and return stale cache
  if (!isServer && cachedCategories && (now - categoriesCacheTime >= CACHE_DURATION_MS)) {
    fetchCategoriesInBackground();
    return cachedCategories;
  }

  try {
    const res = await fetch(`${BASE_URL}/categories/`, { 
      cache: 'no-store',
      ...(isServer ? { signal: AbortSignal.timeout(5000) } : {})
    });
    if (!res.ok) throw new Error('Failed to fetch categories');
    const data = await res.json();
    const parsed = data.map((cat: any) => ({
      id: Number(cat.id),
      name_ru: cat.name_ru,
      name_uz: cat.name_uz,
      slug: cat.slug || '',
      description_ru: cat.description_ru,
      description_uz: cat.description_uz,
    }));
    
    cachedCategories = parsed;
    categoriesCacheTime = Date.now();
    if (isServer) {
      writeToFileCache('categories', parsed);
    }
    return parsed;
  } catch (err) {
    console.error('Error fetching categories from:', `${BASE_URL}/categories/`, err);
    if (!cachedCategories) {
      cachedCategories = fallbacks;
      categoriesCacheTime = Date.now();
    }
    return cachedCategories;
  }
}

export async function getProducts(options?: { category_slug?: string; limit?: number }): Promise<Product[]> {
  if (crmCatalogUrl) {
    const { products, categories } = await getCrmCatalog();
    const selected = categories.find(category => category.slug === options?.category_slug);
    const branch = selected ? categoryBranch(categories, selected.id) : undefined;
    const filtered = branch
      ? products.filter(product => branch.has(product.category_id))
      : options?.category_slug ? products.filter(product => product.category_slug === options.category_slug) : products;
    return options?.limit ? filtered.slice(0, options.limit) : filtered;
  }

  const isServer = typeof window === 'undefined';
  const now = Date.now();

  // If cache is fresh OR we are on the server (which only fetches once during build time)
  if (cachedProducts && (isServer || (now - productsCacheTime < CACHE_DURATION_MS))) {
    let products = [...cachedProducts];
    if (options?.category_slug) {
      products = products.filter(p => (p as any).category_slug === options.category_slug);
    }
    if (options?.limit) {
      products = products.slice(0, options.limit);
    }
    return products;
  }

  // Server-side / Build-time file cache check
  if (isServer) {
    const fileCached = readFromFileCache('products');
    if (fileCached) {
      const normalized = fileCached.map((p: any) => ({
        ...p,
        images: (p.images || []).map((img: string) => getImageUrl(img)),
        images_detail: (p.images_detail || []).map((img: any) => ({
          ...img,
          url: getImageUrl(img.url)
        }))
      }));
      cachedProducts = normalized;
      productsCacheTime = Date.now();
      let products = [...normalized];
      if (options?.category_slug) {
        products = products.filter(p => (p as any).category_slug === options.category_slug);
      }
      if (options?.limit) {
        products = products.slice(0, options.limit);
      }
      return products;
    }
  }

  // If cache expired on client, revalidate in background and return stale cache
  if (!isServer && cachedProducts && (now - productsCacheTime >= CACHE_DURATION_MS)) {
    fetchProductsInBackground();
    let products = [...cachedProducts];
    if (options?.category_slug) {
      products = products.filter(p => (p as any).category_slug === options.category_slug);
    }
    if (options?.limit) {
      products = products.slice(0, options.limit);
    }
    return products;
  }

  try {
    const res = await fetch(`${BASE_URL}/products/`, { 
      cache: 'no-store',
      ...(isServer ? { signal: AbortSignal.timeout(5000) } : {})
    });
    if (!res.ok) throw new Error('Failed to fetch products');
    const data = await res.json();
    const parsed = parseProductsData(data);
    
    cachedProducts = parsed;
    productsCacheTime = Date.now();
    if (isServer) {
      writeToFileCache('products', parsed);
    }

    let products = [...parsed];
    if (options?.category_slug) {
      products = products.filter(p => (p as any).category_slug === options.category_slug);
    }
    if (options?.limit) {
      products = products.slice(0, options.limit);
    }
    return products;
  } catch (err) {
    console.error('Error fetching products from:', `${BASE_URL}/products/`, err);
    return cachedProducts || [];
  }
}

export async function getProductBySlug(slugOrId?: string | number | null): Promise<Product | null> {
  if (!slugOrId) return null;
  const products = await getProducts();
  const targetStr = String(slugOrId).toLowerCase().trim();
  const product = products.find(p => p.slug?.toLowerCase() === targetStr || String(p.id) === targetStr);
  return product || null;
}

export async function getSimilarProducts(categoryId: number, excludeId: number, limit = 4, categorySlug?: string): Promise<Product[]> {
  const products = await getProducts();
  let filtered = products.filter(p => p.id !== excludeId && (p.category_id === categoryId || (categorySlug && p.category_slug === categorySlug)));
  if (filtered.length === 0) {
    filtered = products.filter(p => p.id !== excludeId);
  }
  return filtered.slice(0, limit);
}

export async function getReviews(productId: number): Promise<Review[]> {
  const isServer = typeof window === 'undefined';
  try {
    if (isServer && hasFetchedReviews) {
      const reviews = cachedReviews || [];
      return reviews
        .filter((r: any) => r.product === productId)
        .map((r: any) => ({
          id: r.id,
          author_name: r.username || 'Покупатель',
          rating: r.rating,
          text: r.comment || '',
          created_at: r.created_at || '',
        }));
    }

    if (isServer) {
      hasFetchedReviews = true;
    }

    const res = await fetch(`${BASE_URL}/reviews/`, { 
      cache: 'no-store',
      ...(isServer ? { signal: AbortSignal.timeout(5000) } : {})
    });
    if (!res.ok) throw new Error('Failed to fetch reviews');
    const data = await res.json();
    if (isServer) {
      cachedReviews = data;
    }
    
    return data
      .filter((r: any) => r.product === productId)
      .map((r: any) => ({
        id: r.id,
        author_name: r.username || 'Покупатель',
        rating: r.rating,
        text: r.comment || '',
        created_at: r.created_at || '',
      }));
  } catch (err) {
    console.error('Error fetching reviews:', err);
    if (isServer) {
      cachedReviews = [];
    }
    return [];
  }
}
