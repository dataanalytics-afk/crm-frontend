import { api } from "./api";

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

export interface CreateEmployeePayload {
  firstName: string;
  lastName: string;
  employeeCode: string;
  phone: string;
  password: string;
  roleId: string;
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

export function createEmployee(payload: CreateEmployeePayload): Promise<EmployeeItem> {
  return api<EmployeeItem>("/users", {
    method: "POST",
    body: payload,
  });
}
