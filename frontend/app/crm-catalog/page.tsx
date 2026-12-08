'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

type CatalogProduct = {
  id: number;
  name: string;
  description: string;
  category: string | null;
  unit_price: string;
  currency: 'USD' | 'UZS';
  images: string[];
  available_stock: number;
};

type CatalogPage = {
  next: string | null;
  results: CatalogProduct[];
};

const catalogUrl = process.env.NEXT_PUBLIC_CRM_CATALOG_URL;

export default function CrmCatalogPage() {
  const [page, setPage] = useState(1);
  const [catalog, setCatalog] = useState<CatalogPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!catalogUrl) return;
    const controller = new AbortController();
    async function loadCatalog(url: string) {
      setCatalog(null);
      setFailed(false);
      try {
        const endpoint = new URL(url);
        endpoint.searchParams.set('page', String(page));
        const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Catalog request failed');
        const body: CatalogPage = await response.json();
        setCatalog(body);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void loadCatalog(catalogUrl);
    return () => controller.abort();
  }, [page, refresh]);

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-5 py-12">
      <h1 className="mb-6 text-3xl font-semibold">Каталог StorePCShop</h1>
      {!catalogUrl ? <p>Каталог CRM пока не подключён.</p> : failed ? (
        <div role="alert">
          <p>Не удалось загрузить каталог.</p>
          <button className="mt-3 rounded-md border px-4 py-2" onClick={() => setRefresh(refresh + 1)}>
            Повторить
          </button>
        </div>
      ) : !catalog ? <p role="status">Загрузка товаров…</p> : catalog.results.length === 0 ? (
        <p>На сайте пока нет опубликованных товаров.</p>
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.results.map(product => (
              <li key={product.id} className="overflow-hidden rounded-xl border border-zinc-700">
                {product.images[0] && <Image alt={product.name} src={product.images[0]} width={384} height={224} className="h-56 w-full bg-zinc-900 object-contain" />}
                <div className="space-y-2 p-4">
                  {product.category && <p className="text-sm text-zinc-400">{product.category}</p>}
                  <h2 className="text-lg font-semibold">{product.name}</h2>
                  <p>{new Intl.NumberFormat('ru-UZ', { style: 'currency', currency: product.currency }).format(Number(product.unit_price))}</p>
                  <p>{product.available_stock > 0 ? 'В наличии' : 'Нет в наличии'}</p>
                  {product.description && <p className="line-clamp-3 text-sm text-zinc-400">{product.description}</p>}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center gap-4">
            <button className="rounded-md border px-4 py-2 disabled:opacity-50" disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</button>
            <span>{page}</span>
            <button className="rounded-md border px-4 py-2 disabled:opacity-50" disabled={!catalog.next} onClick={() => setPage(page + 1)}>Далее</button>
          </div>
        </>
      )}
    </main>
  );
}

