import { z } from "zod";

/**
 * Format Zod validation errors for API responses.
 * Uses z.treeifyError() which replaces the deprecated .format() and .flatten() methods in Zod v4.
 */
export function formatZodError(error: z.ZodError): ReturnType<typeof z.treeifyError> {
  return z.treeifyError(error);
}