import { z } from "zod";

export const categorizePriorityRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5_000),
  })
  .strict();

export type CategorizePriorityRequest = z.infer<
  typeof categorizePriorityRequestSchema
>;
