import { z } from "zod";

export const planSessionSchema = z.object({
  kind: z.enum(["gym", "run"]),
  label: z.string().trim().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMin: z.coerce.number().int().min(0).max(1439),
  durationMin: z.coerce.number().int().min(10).max(300),
});
