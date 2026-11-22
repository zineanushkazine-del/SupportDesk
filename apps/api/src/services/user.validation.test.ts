import { UserRole } from "@prisma/client";
import {
  validateUserQuery,
  validateUserUpdate,
} from "./user.validation";

describe("validateUserQuery", () => {
  it("applies pagination defaults and trims search", () => {
    expect(validateUserQuery({ search: "  Ana  " })).toEqual({
      page: 1,
      limit: 20,
      search: "Ana",
    });
  });

  it("accepts each role as a filter", () => {
    for (const role of Object.values(UserRole)) {
      expect(validateUserQuery({ role }).role).toBe(role);
    }
  });

  it("rejects invalid pagination and role values", () => {
    expect(() => validateUserQuery({ page: "0" })).toThrow();
    expect(() => validateUserQuery({ limit: "101" })).toThrow();
    expect(() => validateUserQuery({ role: "owner" })).toThrow();
  });
});

describe("validateUserUpdate", () => {
  it("trims a name and accepts an allowed role", () => {
    expect(validateUserUpdate({ name: "  Ana  ", role: UserRole.agent })).toEqual({
      name: "Ana",
      role: UserRole.agent,
    });
  });

  it("requires a non-empty update with supported fields", () => {
    expect(() => validateUserUpdate({})).toThrow();
    expect(() => validateUserUpdate({ name: "  " })).toThrow();
    expect(() => validateUserUpdate({ role: "owner" })).toThrow();
    expect(() =>
      validateUserUpdate({ name: "Ana", passwordHash: "secret" })
    ).toThrow();
  });
});
