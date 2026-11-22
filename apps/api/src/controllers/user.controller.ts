import { NextFunction, Response } from "express";
import { AuthRequest } from "../auth.middleware";
import { listUsers, updateUser } from "../services/user.service";
import {
  validateUserQuery,
  validateUserUpdate,
} from "../services/user.validation";

export const getUsers = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const query = validateUserQuery(req.query);
    const { users, total } = await listUsers(query);

    res.status(200).json({
      data: users,
      error: null,
      meta: { total },
    });
  } catch (error) {
    next(error);
  }
};

export const patchUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await updateUser(
      String(req.params.id),
      validateUserUpdate(req.body)
    );

    if (!user) {
      res.status(404).json({
        data: null,
        error: { message: "User not found" },
        meta: null,
      });
      return;
    }

    res.status(200).json({
      data: user,
      error: null,
      meta: null,
    });
  } catch (error) {
    next(error);
  }
};
