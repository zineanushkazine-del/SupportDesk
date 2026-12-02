import { Response, NextFunction } from "express";
import { AuthRequest } from "../auth.middleware";
import { validateTicketQuery } from "../services/ticket-query.validation";
import {
  fetchAllTickets,
  fetchTicketById,
  addTicket,
  editTicket,
  partiallyUpdateTicket,
  TicketCategoryUnavailableError,
} from "../services/ticket.service";
import { validateTicketPatch } from "../services/ticket-update.validation";
import { validateTicketCategory } from "../services/ticket-create.validation";

export const getTickets = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        data: null,
        error: { message: "Authentication required" },
        meta: null,
      });
      return;
    }

    const query = validateTicketQuery(req.query);
    const { tickets, total } = await fetchAllTickets(
      req.user.userId,
      req.user.role,
      query
    );

    res.status(200).json({
      data: tickets,
      error: null,
      meta: {
        total,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getTicketById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        data: null,
        error: { message: "Authentication required" },
        meta: null,
      });
      return;
    }

    const ticket = await fetchTicketById(
      String(req.params.id),
      req.user.userId,
      req.user.role
    );

    if (!ticket) {
      res.status(404).json({
        data: null,
        error: { message: "Ticket not found" },
        meta: null,
      });
      return;
    }

    res.status(200).json({
      data: ticket,
      error: null,
      meta: null,
    });
  } catch (error) {
    next(error);
  }
};

export const postTicket = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        data: null,
        error: { message: "Authentication required" },
        meta: null,
      });
      return;
    }

    const category = validateTicketCategory(req.body?.category);
    const ticket = await addTicket(
      {
        ...req.body,
        ...(category !== undefined ? { category } : {}),
      },
      req.user.userId
    );

    res.status(201).json({
      data: ticket,
      error: null,
      meta: null,
    });
  } catch (error) {
    if (error instanceof TicketCategoryUnavailableError) {
      res.status(400).json({
        data: null,
        error: { message: "The selected category is no longer available." },
        meta: null,
      });
      return;
    }

    next(error);
  }
};

export const putTicket = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        data: null,
        error: { message: "Authentication required" },
        meta: null,
      });
      return;
    }

    const ticket = await editTicket(
      String(req.params.id),
      req.body,
      req.user.userId,
      req.user.role
    );

    res.status(200).json({
      data: ticket,
      error: null,
      meta: null,
    });
  } catch (error) {
    next(error);
  }
};

export const patchTicket = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        data: null,
        error: { message: "Authentication required" },
        meta: null,
      });
      return;
    }

    const updates = validateTicketPatch(req.body);

    if (updates.assigneeId !== undefined && req.user.role !== "admin") {
      res.status(403).json({
        data: null,
        error: {
          message: "Only admins can assign tickets to support users",
        },
        meta: null,
      });
      return;
    }

    const ticket = await partiallyUpdateTicket(
      String(req.params.id),
      updates,
      req.user.userId,
      req.user.role
    );

    if (!ticket) {
      res.status(400).json({
        data: null,
        error: {
          message: "Assignee must be an existing support agent",
        },
        meta: null,
      });
      return;
    }

    res.status(200).json({
      data: ticket,
      error: null,
      meta: null,
    });
  } catch (error) {
    next(error);
  }
};