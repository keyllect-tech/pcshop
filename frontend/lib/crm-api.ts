import type { Category, ListingSeo, Product } from './api';

export const crmCatalogUrl = process.env.NEXT_PUBLIC_CRM_CATALOG_URL
  ?? 'https://wandering-elsi-dus-28ce7dfb.apps.mistral.run/api/v1/storefront/catalog/';
type CatalogRow = ListingSeo & {
  id: number;
  name: string;
  name_uz?: string;
  description: string;
  description_uz?: string;
  category: string | null;
  category_id: number | null;
  unit_price: string;
  currency: 'UZS' | 'USD';
  images: string[];
  available_stock: number;
  specifications: Record<string, string>;
};

type CategoryRow = ListingSeo & Pick<Category, 'parent' | 'photo_url' | 'description_ru' | 'description_uz'> & {
  id: number;
  name: string;
  name_uz?: string;
};

async function fetchCatalogPages<Row>(endpoint: URL): Promise<Row[]> {
  const rows: Row[] = [];
  for (let page = 1; ; page += 1) {
    endpoint.searchParams.set('page', String(page));
    const response = await fetch(endpoint, {
      cache: typeof window === 'undefined' ? 'force-cache' : 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('CRM catalog is temporarily unavailable');
    const data: { results: Row[]; next: string | null } = await response.json();
    rows.push(...data.results);
    if (!data.next) return rows;
  }
}

export function categoryBranch(categories: Category[], root: number): Set<number> {
  const children = new Map<number, number[]>();
  for (const category of categories) {
    if (category.parent == null) continue;
    const siblings = children.get(category.parent) ?? [];
    siblings.push(category.id);
    children.set(category.parent, siblings);
  }
  const included = new Set<number>();
  const pending = [root];
  while (pending.length) {
    const id = pending.pop()!;
    if (included.has(id)) continue;
    included.add(id);
    pending.push(...(children.get(id) ?? []));
  }
  return included;
}

async function loadCatalog(): Promise<{ products: Product[]; categories: Category[] }> {
  const [rows, allCategories] = await Promise.all([
    fetchCatalogPages<CatalogRow>(new URL(crmCatalogUrl!)),
    fetchCatalogPages<CategoryRow>(
      new URL('../categories/', crmCatalogUrl!),
    ),
  ]);
  const categories = allCategories.map(row => ({
    ...row, slug: 'crm-category-' + row.id, name_ru: row.name, name_uz: row.name_uz || row.name,
    description_uz: row.description_uz || row.description_ru,
  }));
  const products: Product[] = rows.map(row => ({
    ...row,
    id: row.id, slug: 'crm-product-' + row.id, category_id: row.category_id ?? 0,
    category_slug: row.category_id ? 'crm-category-' + row.category_id : undefined,
    name_ru: row.name, name_uz: row.name_uz || row.name,
    description_ru: row.description, description_uz: row.description_uz || row.description,
    price: Number(row.unit_price), currency: row.currency, old_price: null, stock: row.available_stock,
    specs: row.specifications, images: row.images, is_featured: false, is_new: false,
    is_weekly_offer: false, warranty_months: 0, brand: '', created_at: '',
  }));
  return { products, categories };
}

let inFlight: ReturnType<typeof loadCatalog> | undefined;
export function getCrmCatalog() {
  inFlight ??= loadCatalog().finally(() => { inFlight = undefined; });
  return inFlight;
}

type CheckoutItem = {
  product: number;
  quantity: number;
  expected_unit_price: string;
  expected_currency: 'UZS' | 'USD';
};

export class CartPriceChangedError extends Error {}

export async function checkoutCrm(
  values: { name: string; phone: string; address: string; comment: string; items: CheckoutItem[] },
  key: string,
) {
  const endpoint = new URL('../checkout/', crmCatalogUrl!);
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(values),
  });
  if (response.status === 409) {
    const data: { error?: { code?: string } } = await response.json();
    if (data.error?.code === 'cart_price_changed') throw new CartPriceChangedError();
  }
  if (!response.ok) throw new Error('CRM did not accept the checkout request');
  const data: { number?: string } = await response.json();
  if (!data.number) throw new Error('The CRM order number is missing');
  return data.number;
}
