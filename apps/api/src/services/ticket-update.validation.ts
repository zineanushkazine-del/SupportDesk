import { TicketPriority, TicketStatus } from "@prisma/client";
import { z } from "zod";

const ticketPatchSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    description: z.string().min(1).optional(),
    priority: z.enum(TicketPriority).optional(),
    status: z.enum(TicketStatus).optional(),
    assigneeId: z.string().trim().min(1).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one ticket field must be provided",
  });

export type TicketPatchInput = z.infer<typeof ticketPatchSchema>;

export const validateTicketPatch = (input: unknown): TicketPatchInput =>
  ticketPatchSchema.parse(input);
