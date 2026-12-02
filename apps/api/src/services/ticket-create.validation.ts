import { z } from "zod";

const ticketCategorySchema = z.string().trim().min(1).max(100);

export const validateTicketCategory = (
  input: unknown
): string | undefined =>
  input === undefined ? undefined : ticketCategorySchema.parse(input);
