import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "./env";
import { findUserById } from "./repositories/auth.repository";

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: "customer" | "agent" | "admin";
  };
}

interface JwtPayload {
  userId: string;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({
      data: null,
      error: { message: "Authentication token required" },
      meta: null,
    });
    return;
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    res.status(401).json({
      data: null,
      error: { message: "Invalid authentication token" },
      meta: null,
    });
    return;
  }

  let decoded: JwtPayload;

  try {
    decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch {
    res.status(401).json({
      data: null,
      error: { message: "Invalid or expired authentication token" },
      meta: null,
    });
    return;
  }

  if (typeof decoded.userId !== "string") {
    res.status(401).json({
      data: null,
      error: { message: "Invalid authentication token" },
      meta: null,
    });
    return;
  }

  try {
    const user = await findUserById(decoded.userId);

    if (!user) {
      res.status(401).json({
        data: null,
        error: { message: "Invalid or expired authentication token" },
        meta: null,
      });
      return;
    }

    req.user = {
      userId: user.id,
      role: user.role,
    };
    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole = (
  ...allowedRoles: Array<"customer" | "agent" | "admin">
) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        data: null,
        error: { message: "You do not have permission to access this resource" },
        meta: null,
      });
      return;
    }

    next();
  };
};