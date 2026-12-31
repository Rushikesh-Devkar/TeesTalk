import { Category, Product, Variant } from '../lib';
export type Cat = Category & { isVisible: boolean };
export type Full = Product & { category: string; care?: string; isPublished: boolean; isFeatured?: boolean; isBestseller?: boolean; hangerImage?: string; modelImage?: string; showOnRail?: boolean; railOrder?: number; variants: (Variant & { sku: string })[] };
export type Row = { _id?: string; size: string; color: string; sku: string; price: string; salePrice: string; stock: string };
export const row = (): Row => ({ size: 'M', color: '', sku: '', price: '', salePrice: '', stock: '' });
export const empty = { name: '', category: '', description: '', material: '', care: '', fit: '', isPublished: false, isFeatured: false, isBestseller: false, hangerImage: '', modelImage: '', showOnRail: true, railOrder: 0, images: [] as string[] };

export async function send<T = unknown>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/v1${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message ?? 'Request failed');
  return data as T;
}

export async function upload(file: File) {
  const s = await send<{ cloud: string; key: string; timestamp: number; signature: string }>('/admin/upload-signature', 'POST');
  const body = new FormData();
  Object.entries({ file, folder: 'teestalk', api_key: s.key, timestamp: String(s.timestamp), signature: s.signature }).forEach(([k, v]) => body.append(k, v));
  const res = await fetch(`https://api.cloudinary.com/v1_1/${s.cloud}/image/upload`, { method: 'POST', body });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message ?? 'Upload failed');
  return data.secure_url as string;
}

