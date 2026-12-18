import type { Request } from 'express';

export type AdminRole = 'admin' | 'editor';

export interface AdminPrincipal {
  id: string;
  email: string;
  role: AdminRole;
  sections: string[];
}

export interface AuthenticatedRequest extends Request {
  admin: AdminPrincipal;
}
