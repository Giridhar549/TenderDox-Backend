import { Response, NextFunction } from 'express';
import { verifyToken, TokenPayload } from '../utils/auth.utils';
import { Role } from '@prisma/client';
import { Request } from 'express';

// Define request with user context
export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

/**
 * Middleware to authenticate requests via JWT Bearer token
 */
export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

/**
 * Middleware to authorize requests based on User Roles (RBAC)
 */
export function authorize(allowedRoles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized. Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role as Role)) {
      return res.status(403).json({ 
        error: 'Forbidden. You do not have permission to access this resource.' 
      });
    }

    next();
  };
}
