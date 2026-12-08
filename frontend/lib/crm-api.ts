import type { Category, Product } from './api';

export const crmCatalogUrl = process.env.NEXT_PUBLIC_CRM_CATALOG_URL
  ?? 'https://wandering-elsi-dus-28ce7dfb.apps.mistral.run/api/v1/storefront/catalog/';
type CatalogRow = {
  id: number;
  name: string;
  description: string;
  category: string | null;
  category_id: number | null;
  unit_price: string;
  currency: 'UZS' | 'USD';
  images: string[];
  available_stock: number;
  specifications: Record<string, string>;
};

async function loadCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  const products: Product[] = [];
  const categories = new Map<number, Category>();
  for (let page = 1; ; page += 1) {
    const url = new URL(crmCatalogUrl!);
    url.searchParams.set('page', String(page));
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('CRM catalog is temporarily unavailable');
    const data: { results: CatalogRow[]; next: string | null } = await response.json();
    for (const row of data.results) {
      const categorySlug = row.category_id ? 'crm-category-' + row.category_id : undefined;
      if (row.category_id && categorySlug && row.category) {
        categories.set(row.category_id, {
          id: row.category_id, slug: categorySlug, name_ru: row.category, name_uz: row.category,
        });
      }
      products.push({
        id: row.id, slug: 'crm-product-' + row.id, category_id: row.category_id ?? 0, category_slug: categorySlug,
        name_ru: row.name, name_uz: row.name, description_ru: row.description, description_uz: row.description,
        price: Number(row.unit_price), currency: row.currency, old_price: null, stock: row.available_stock,
        specs: row.specifications, images: row.images, is_featured: false, is_new: false,
        is_weekly_offer: false, warranty_months: 0, brand: '', created_at: '',
      });
    }
    if (!data.next) return { products, categories: Array.from(categories.values()) };
  }
}

let inFlight: ReturnType<typeof loadCatalog> | undefined;
export function getCrmCatalog() {
  inFlight ??= loadCatalog().finally(() => { inFlight = undefined; });
  return inFlight;
}

export async function checkoutCrm(
  values: { name: string; phone: string; address: string; comment: string; items: Array<{ product: number; quantity: number }> },
  key: string,
) {
  const endpoint = new URL('../checkout/', crmCatalogUrl!);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(values),
  });
  if (!response.ok) throw new Error('CRM did not accept the checkout request');
  const data: { number?: string } = await response.json();
  if (!data.number) throw new Error('The CRM order number is missing');
  return data.number;
}

