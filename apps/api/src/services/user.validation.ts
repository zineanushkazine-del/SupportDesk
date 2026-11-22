import { UserRole } from "@prisma/client";
import { z } from "zod";

const positiveIntegerQuery = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(Number.MAX_SAFE_INTEGER));

const userQuerySchema = z
  .object({
    page: positiveIntegerQuery.optional(),
    limit: positiveIntegerQuery.refine((value) => value <= 100).optional(),
    role: z.enum(UserRole).optional(),
    search: z
      .string()
      .trim()
      .transform((value) => (value === "" ? undefined : value))
      .optional(),
  })
  .strict();

const userUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    role: z.enum(UserRole).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one user field must be provided",
  });

export interface UserListQuery {
  page: number;
  limit: number;
  role?: UserRole;
  search?: string;
}

export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const validateUserQuery = (query: unknown): UserListQuery => {
  const parsed = userQuerySchema.parse(query);

  return {
    page: parsed.page ?? 1,
    limit: parsed.limit ?? 20,
    ...(parsed.role !== undefined ? { role: parsed.role } : {}),
    ...(parsed.search !== undefined ? { search: parsed.search } : {}),
  };
};

export const validateUserUpdate = (input: unknown): UserUpdateInput =>
  userUpdateSchema.parse(input);
