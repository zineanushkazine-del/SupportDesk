import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import { AuthRequest, requireAuth, requireRole } from "./auth.middleware";
import { env } from "./env";
import { findUserById } from "./repositories/auth.repository";

jest.mock("./repositories/auth.repository", () => ({
  findUserById: jest.fn(),
}));

const mockFindUserById = jest.mocked(findUserById);

const createRequest = (token: string): AuthRequest =>
  ({
    headers: { authorization: `Bearer ${token}` },
  }) as AuthRequest;

const createRoleRequest = (
  role?: NonNullable<AuthRequest["user"]>["role"]
): AuthRequest =>
  ({
    user: role ? { userId: "user-1", role } : undefined,
  }) as AuthRequest;

const createResponse = () => {
  const response = {
    status: jest.fn(),
    json: jest.fn(),
  };
  response.status.mockReturnValue(response);
  return response as unknown as Response;
};

describe("requireAuth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ["customer", "admin"],
    ["admin", "customer"],
  ] as const)(
    "uses the current database role instead of the JWT role (%s -> %s)",
    async (tokenRole, currentRole) => {
      const user = {
        id: "user-1",
        name: "Test User",
        email: "user@example.test",
        role: currentRole,
      };
      const token = jwt.sign(
        { userId: user.id, role: tokenRole },
        env.JWT_SECRET
      );
      const req = createRequest(token);
      const res = createResponse();
      const next = jest.fn() as NextFunction;
      mockFindUserById.mockResolvedValue(user);

      await requireAuth(req, res, next);

      expect(mockFindUserById).toHaveBeenCalledWith(user.id);
      expect(req.user).toEqual({ userId: user.id, role: currentRole });
      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    }
  );

  it("rejects a valid token when its user no longer exists", async () => {
    const token = jwt.sign(
      { userId: "missing-user", role: "admin" },
      env.JWT_SECRET
    );
    const res = createResponse();
    mockFindUserById.mockResolvedValue(null);

    await requireAuth(createRequest(token), res, jest.fn() as NextFunction);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      data: null,
      error: { message: "Invalid or expired authentication token" },
      meta: null,
    });
  });

  describe("requireRole", () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it("allows an admin when admin is specified", () => {
      const req = createRoleRequest("admin");
      const res = createResponse();
      const next = jest.fn() as NextFunction;

      requireRole("admin")(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });

    it("returns 403 Forbidden when a customer is restricted to admins", () => {
      const req = createRoleRequest("customer");
      const res = createResponse();
      const next = jest.fn() as NextFunction;

      requireRole("admin")(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        data: null,
        error: { message: "You do not have permission to access this resource" },
        meta: null,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("returns 403 Forbidden when req.user is missing", () => {
      const req = createRoleRequest();
      const res = createResponse();
      const next = jest.fn() as NextFunction;

      requireRole("admin")(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        data: null,
        error: { message: "You do not have permission to access this resource" },
        meta: null,
      });
      expect(next).not.toHaveBeenCalled();
    });

    it("calls next when the request role is in the allowed roles", () => {
      const req = createRoleRequest("agent");
      const res = createResponse();
      const next = jest.fn() as NextFunction;

      requireRole("customer", "agent")(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    });
  });

  it("forwards database errors to the error handler", async () => {
    const token = jwt.sign(
      { userId: "user-1", role: "admin" },
      env.JWT_SECRET
    );
    const error = new Error("Database unavailable");
    const next = jest.fn() as NextFunction;
    mockFindUserById.mockRejectedValue(error);

    await requireAuth(createRequest(token), createResponse(), next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
