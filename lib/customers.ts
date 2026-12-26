import { api } from "./api";

export type Customer = {
  id: string;
  customerName: string;
  companyName: string;
  address: string;
  contactNumber: string;
  anotherNumber: string | null;
  email: string | null;
  convertedBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = Pick<Customer, "customerName" | "companyName" | "address" | "contactNumber" | "anotherNumber" | "email" | "convertedBy">;
export type CustomerPage = { rows: Customer[]; nextCursor: string | null };
export type CustomerImportSource = { sourceSpreadsheet: string; sourceTab: string; sourceRow: number };
export type CustomerImportUnresolved = { source: CustomerImportSource; partyName: string; reason: string; matchedSources: CustomerImportSource[]; available: { customerName: string; companyName: string; address: string; contactNumber: string }; missingFields: string[] };
export type CustomerImportSummary = { scanned: number; assigned: number; uniqueAssigned: number; eligible: number; importable: number; duplicates: number; unresolved: number };
export type CustomerImportTab = { sourceSpreadsheet: string; sourceTab: string; scanned: number; eligible: number; importable: number; skipped: Record<string, number>; unresolved: CustomerImportUnresolved[] };
export type CustomerImportPreview = { summary: CustomerImportSummary; tabs: CustomerImportTab[]; records: { sourceTab: string; sourceRow: number; customerName: string; companyName: string; address: string; contactNumber: string; matchedSources: CustomerImportSource[] }[] };
export type CustomerImportResult = { imported: number; duplicates: number; tabs: CustomerImportTab[] };

export function previewSoniaCustomers() {
  return api<CustomerImportPreview>("/customers/import/preview");
}

export function importSoniaCustomers() {
  return api<CustomerImportResult>("/customers/import", { method: "POST" });
}

export function listCustomers(cursor?: string) {
  return api<CustomerPage>(`/customers?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
}

export function getCustomer(id: string) {
  return api<Customer>(`/customers/${encodeURIComponent(id)}`);
}

export function createCustomer(input: CustomerInput) {
  return api<Customer>("/customers", { method: "POST", body: input });
}

export function updateCustomer(id: string, input: CustomerInput) {
  return api<Customer>(`/customers/${encodeURIComponent(id)}`, { method: "PATCH", body: input });
}
