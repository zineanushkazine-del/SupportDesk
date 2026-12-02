import { apiRequest } from "../../../lib/api-client";

export type AdminUserRole = "customer" | "agent" | "admin";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminUserRole;
  createdAt: string;
}

export interface AdminUserListOptions {
  page?: number;
  limit?: number;
  role?: AdminUserRole;
  search?: string;
}

export interface AdminUserListResult {
  users: AdminUser[];
  total: number;
}

interface ApiResponse<T> {
  data: T;
  error: null;
  meta: { total: number } | null;
}

export interface UpdateAdminUserInput {
  name?: string;
  role?: AdminUserRole;
}

export async function listAdminUsers(
  options: AdminUserListOptions = {}
): Promise<AdminUserListResult> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: String(options.limit ?? 20),
  });

  if (options.role) {
    query.set("role", options.role);
  }
  if (options.search?.trim()) {
    query.set("search", options.search.trim());
  }

  const response = await apiRequest<ApiResponse<AdminUser[]>>(
    `/users?${query.toString()}`
  );

  if (!response.meta) {
    throw new Error("The user service returned an invalid response.");
  }

  return {
    users: response.data,
    total: response.meta.total,
  };
}

export async function updateAdminUser(
  id: string,
  updates: UpdateAdminUserInput
): Promise<AdminUser> {
  const response = await apiRequest<ApiResponse<AdminUser>>(
    `/users/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(updates),
    }
  );

  return response.data;
}
