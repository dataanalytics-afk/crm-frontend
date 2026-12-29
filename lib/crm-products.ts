import { api } from "./api";

export type CrmProduct = { id: string; name: string; createdAt: string; updatedAt: string };
export type CrmVariant = { id: string; productId: string; name: string; createdAt: string; updatedAt: string };
export type CrmProductDetail = CrmProduct & { variants: CrmVariant[] };
export type CrmProductPage = { rows: CrmProduct[]; nextCursor: string | null };

const path = (id: string) => `/products/${encodeURIComponent(id)}`;
export const listCrmProducts = (cursor?: string) => api<CrmProductPage>(`/products?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
export const getCrmProduct = (id: string) => api<CrmProductDetail>(path(id));
export const createCrmProduct = (name: string) => api<CrmProduct>("/products", { method: "POST", body: { name } });
export const renameCrmProduct = (id: string, name: string) => api<CrmProduct>(path(id), { method: "PATCH", body: { name } });
export const deleteCrmProduct = (id: string) => api<void>(path(id), { method: "DELETE" });
export const createCrmVariant = (id: string, name: string) => api<CrmVariant>(`${path(id)}/variants`, { method: "POST", body: { name } });
export const renameCrmVariant = (id: string, variantId: string, name: string) => api<CrmVariant>(`${path(id)}/variants/${encodeURIComponent(variantId)}`, { method: "PATCH", body: { name } });
export const deleteCrmVariant = (id: string, variantId: string) => api<void>(`${path(id)}/variants/${encodeURIComponent(variantId)}`, { method: "DELETE" });
