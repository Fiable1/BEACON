export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roleId: string;
  roleName: string;
  permissions: string[];
}

export interface RequestWithUser {
  user?: AuthUser;
  requestId?: string;
  ip?: string;
  originalUrl: string;
  method: string;
  params: Record<string, string>;
  body: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
  route?: { path?: string };
}
