import { z } from 'zod';

/** A note name such as "C4", "F#5" or "Bb3", or "R" for a rest. */
const noteNameSchema = z.string().regex(/^(R|[A-G][#b]?[0-8])$/);

export const melodySchema = z.object({
  /** Beats per minute; note lengths below are expressed in beats. */
  tempoBpm: z.number().positive().max(300),
  notes: z.array(z.tuple([noteNameSchema, z.number().positive().max(16)])).min(1),
});
export type Melody = z.infer<typeof melodySchema>;
