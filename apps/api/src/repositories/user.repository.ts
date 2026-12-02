import { Prisma, UserRole } from "@prisma/client";
import prisma from "../prisma";
import { UserListQuery, UserUpdateInput } from "../services/user.validation";

const safeUserFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export const getAllUsers = async (query: UserListQuery) => {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const skip = (query.page - 1) * query.limit;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: safeUserFields,
      orderBy: { createdAt: "desc" },
      skip,
      take: query.limit,
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total };
};

export const updateUserById = (
  id: string,
  data: UserUpdateInput
) => {
  return prisma.user.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.role !== undefined ? { role: data.role as UserRole } : {}),
    },
    select: safeUserFields,
  });
};
