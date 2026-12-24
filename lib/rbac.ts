import { api, downloadFile, uploadBinary } from "./api";

export interface RoleItem {
  id: string;
  name: string;
  permissions: string[];
  createdAt?: string;
}

export interface PermissionItem {
  id: string;
  name: string;
}

export interface EmployeeItem {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  employeeCode: string;
  phone: string;
  roleId: string;
  role: string;
  createdAt: string;
}

export type EmploymentStatus = "active" | "on_leave" | "inactive" | "terminated";

export interface EmployeeDetails {
  userId: string;
  roleId: string;
  role: string;
  firstName: string;
  lastName: string | null;
  employeeCode: string;
  phone: string;
  department: string | null;
  designation: string | null;
  joiningDate: string | null;
  employmentStatus: EmploymentStatus;
  personalEmail: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  address: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankIfsc: string | null;
  createdAt: string;
}

export type EmployeeDetailsInput = Pick<EmployeeDetails, "firstName" | "employeeCode" | "phone" | "department" | "designation" | "joiningDate" | "employmentStatus"> &
  Partial<Pick<EmployeeDetails, "lastName" | "personalEmail" | "emergencyContactName" | "emergencyContactPhone" | "address" | "bankName" | "bankAccountNumber" | "bankIfsc">>;

export type CreateEmployeePayload = EmployeeDetailsInput & { password: string; roleId: string };

export type EmployeeFileKind = "photo" | "document";

export interface EmployeeFileItem {
  id: string;
  kind: EmployeeFileKind;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

const filesPath = (id: string) => `/users/${encodeURIComponent(id)}/files`;

export function fetchEmployeeFiles(id: string): Promise<EmployeeFileItem[]> {
  return api<EmployeeFileItem[]>(filesPath(id));
}

export function uploadEmployeeFile(id: string, kind: EmployeeFileKind, file: File): Promise<EmployeeFileItem> {
  return uploadBinary<EmployeeFileItem>(`${filesPath(id)}/${kind}`, file);
}

export function downloadEmployeeFile(id: string, file: EmployeeFileItem): Promise<void> {
  return downloadFile(`${filesPath(id)}/${encodeURIComponent(file.id)}`, file.filename);
}

export function deleteEmployeeFile(id: string, fileId: string): Promise<void> {
  return api<void>(`${filesPath(id)}/${encodeURIComponent(fileId)}`, { method: "DELETE" });
}

export function fetchRoles(): Promise<RoleItem[]> {
  return api<RoleItem[]>("/roles");
}

export function fetchPermissions(): Promise<PermissionItem[]> {
  return api<PermissionItem[]>("/roles/permissions");
}

export function createRole(name: string): Promise<RoleItem> {
  return api<RoleItem>("/roles", {
    method: "POST",
    body: { name, permissions: [] },
  });
}

export function updateRolePermissions(roleId: string, permissions: string[]): Promise<RoleItem> {
  return api<RoleItem>(`/roles/${roleId}/permissions`, {
    method: "PUT",
    body: { permissions },
  });
}

export function fetchEmployees(): Promise<EmployeeItem[]> {
  return api<EmployeeItem[]>("/users");
}

export function changeEmployeeRole(employeeId: string, roleId: string): Promise<Pick<EmployeeItem, "id" | "roleId" | "role">> {
  return api<Pick<EmployeeItem, "id" | "roleId" | "role">>(`/users/${employeeId}/role`, {
    method: "PATCH",
    body: { roleId },
  });
}

export function fetchEmployeeDetails(id: string): Promise<EmployeeDetails> {
  return api<EmployeeDetails>(`/users/${encodeURIComponent(id)}/details`);
}

export function updateEmployeeDetails(id: string, payload: Partial<EmployeeDetailsInput>): Promise<EmployeeDetails> {
  return api<EmployeeDetails>(`/users/${encodeURIComponent(id)}/details`, { method: "PATCH", body: payload });
}

export function resetEmployeePassword(id: string, password: string): Promise<void> {
  return api<void>(`/users/${encodeURIComponent(id)}/reset-password`, { method: "POST", body: { password } });
}

export function createEmployee(payload: CreateEmployeePayload): Promise<EmployeeItem> {
  return api<EmployeeItem>("/users", {
    method: "POST",
    body: payload,
  });
}
