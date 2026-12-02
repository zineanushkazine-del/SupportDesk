import { findUserById } from "../repositories/auth.repository";
import {
  getAllUsers,
  updateUserById,
} from "../repositories/user.repository";
import {
  UserListQuery,
  UserUpdateInput,
} from "./user.validation";

export const listUsers = (query: UserListQuery) => getAllUsers(query);

export const updateUser = async (id: string, input: UserUpdateInput) => {
  const existingUser = await findUserById(id);
  if (!existingUser) {
    return null;
  }

  return updateUserById(id, input);
};
