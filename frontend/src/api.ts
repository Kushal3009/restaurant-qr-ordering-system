export type RoleCode = "ADMIN" | "MANAGER" | "KITCHEN";
export interface Staff {
  id: string;
  email: string;
  displayName: string;
  status: "INVITED" | "ACTIVE" | "DISABLED";
  roles: RoleCode[];
  permissions: string[];
  createdAt: string;
  updatedAt: string;
}
export interface StaffList {
  items: Staff[];
  total: number;
  page: number;
  limit: number;
}
export interface Access {
  token: string;
  purpose: string;
  expiresAt: string;
}
export interface Invitation {
  staff: Staff;
  access: Access;
}
export interface Role {
  code: RoleCode;
  name: string;
  permissions: string[];
}
export interface Permission {
  code: string;
  description: string;
  editable: boolean;
}
export interface RoleData {
  roles: Role[];
  permissions: Permission[];
}
export interface LoginResult {
  token: string;
  expiresAt: string;
  staff: Staff;
}
const sessionKey = "restaurant.staff.session";
const validationMessages: Record<string, string> = {
  displayName: "Enter a full name between 1 and 100 characters.",
  email: "Enter a valid email address.",
  password: "Use a password between 12 and 128 characters.",
  currentPassword: "Enter your current password.",
  newPassword: "Use a new password between 12 and 128 characters.",
  roles: "Choose at least one supported team role.",
  status: "Choose an available account status.",
  token: "Use the complete setup or recovery token shared by your admin.",
  permissions: "Choose supported permissions without duplicates.",
};
export const session = {
  get: () => sessionStorage.getItem(sessionKey),
  set: (token: string) => sessionStorage.setItem(sessionKey, token),
  clear: () => sessionStorage.removeItem(sessionKey),
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public correlationId?: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true,
  responseType: "json" | "blob" = "json",
): Promise<T> {
  const token = authenticated ? session.get() : null;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: {
        ...(options.body && !(options.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    throw new ApiError(
      0,
      "We couldn’t connect. Check your connection and try again. If you were saving a change, refresh to check whether it was saved.",
    );
  }
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (token === session.get() && authenticated && response.status === 401)
      window.dispatchEvent(new Event("session-expired"));
    if (token === session.get() && authenticated && response.status === 403)
      window.dispatchEvent(new Event("access-changed"));
    const details = result.details
      ?.map(
        (item: { field: string; message: string }) =>
          validationMessages[item.field.split(".")[0]] || item.message,
      )
      .join(" ");
    throw new ApiError(
      response.status,
      details ||
        result.error ||
        "We couldn’t complete that action. Please try again.",
      result.correlationId,
    );
  }
  if (response.status === 204) return undefined as T;
  return responseType === "blob"
    ? ((await response.blob()) as T)
    : response.json();
}
export const body = (value: unknown) => JSON.stringify(value);
