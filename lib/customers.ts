import { api } from "./api";

export type Customer = {
  id: string;
  customerName: string | null;
  customerType: "normal" | "industry" | null;
  companyName: string | null;
  address: string | null;
  contactNumber: string | null;
  anotherNumber: string | null;
  email: string | null;
  convertedBy: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerInput = Pick<Customer, "customerName" | "customerType" | "companyName" | "address" | "contactNumber" | "anotherNumber" | "email" | "convertedBy"> & { assignedTo?: string | null };

export function customerDisplayName(customer: Customer): string {
  return customer.customerName?.trim() || customer.companyName?.trim() || "Unnamed customer";
}
export type CustomerPage = { rows: Customer[]; nextCursor: string | null };
export type CustomerCallInput = {
  outcome: "connected" | "no_answer" | "busy" | "switched_off" | "wrong_number" | "callback_requested";
  purpose: "payment" | "product_requirement";
  response: string | null;
  interest: "needs_quote" | "has_stock" | "order_expected" | "not_interested" | null;
  nextAction: "call" | "visit" | "send_quote" | "send_sample" | "none";
  followUpAt: string | null;
  assignedTo?: string | null;
};
export type CustomerCall = Omit<CustomerCallInput, "purpose"> & { purpose: CustomerCallInput["purpose"] | null } & {
  id: string; customerId: string; assignedTo: string | null; createdBy: string; createdAt: string;
  completedAt: string | null; completedBy: string | null;
};
export type CallAssignee = { id: string; firstName: string; lastName: string | null };
export type CustomerCallPage = { rows: CustomerCall[]; nextCursor: string | null };
export type CustomerFollowUpPage = { rows: { call: CustomerCall; customer: Customer }[]; nextCursor: string | null };

export const callLabels: Record<CustomerCallInput["purpose"] | CustomerCallInput["outcome"] | CustomerCallInput["nextAction"] | NonNullable<CustomerCallInput["interest"]>, string> = {
  payment: "Payment", product_requirement: "Product requirement",
  connected: "Connected", no_answer: "No answer", busy: "Busy", switched_off: "Switched off", wrong_number: "Wrong number", callback_requested: "Callback requested",
  needs_quote: "Needs quote", has_stock: "Has stock", order_expected: "Order expected", not_interested: "Not interested",
  call: "Call", visit: "Visit", send_quote: "Send quote", send_sample: "Send sample", none: "None",
};

export function customerCallsPath(id: string, cursor?: string) {
  return `/customers/${encodeURIComponent(id)}/calls?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
}
export function customerFollowUpsPath(cursor?: string) {
  return `/customers/follow-ups?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
}
export function createCustomerCall(id: string, input: CustomerCallInput) {
  return api<CustomerCall>(`/customers/${encodeURIComponent(id)}/calls`, { method: "POST", body: input });
}
export function completeCustomerCall(id: string, callId: string) {
  return api<CustomerCall>(`/customers/${encodeURIComponent(id)}/calls/${encodeURIComponent(callId)}/complete`, { method: "POST" });
}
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
