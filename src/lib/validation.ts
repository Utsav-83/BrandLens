import { z } from "zod";

/**
 * Shared validation schema for :id route parameters.
 * Matches the Prisma model primary key format (UUID).
 */
export const idParamSchema = z
  .string()
  .uuid("Invalid ID format. Parameter must be a valid UUID.");

/**
 * Shared validation schema for the demo auth role parameter.
 */
export const demoRoleSchema = z.enum({
  creator: "creator",
  manager: "manager",
  reviewer: "reviewer",
  legal_reviewer: "legal_reviewer",
  admin: "admin",
});
