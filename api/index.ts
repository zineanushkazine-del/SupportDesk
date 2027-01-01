import type { Request, Response } from "express";
import app from "../apps/api/src/app";

export default function handler(req: Request, res: Response): void {
  const apiPrefix = "/api";

  if (
    req.url === apiPrefix ||
    req.url.startsWith(`${apiPrefix}/`) ||
    req.url.startsWith(`${apiPrefix}?`)
  ) {
    const pathAfterPrefix = req.url.slice(apiPrefix.length);
    req.url = pathAfterPrefix.startsWith("/")
      ? pathAfterPrefix
      : `/${pathAfterPrefix}`;
  }

  app(req, res);
}
