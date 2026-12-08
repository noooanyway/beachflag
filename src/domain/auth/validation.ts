import { z } from "zod";
import { userRoles, userStatuses, verifiedTypes } from "./roles";

export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(180)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(10, "A password deve ter pelo menos 10 caracteres.")
  .max(200)
  .regex(/[A-Z]/, "A password deve incluir uma maiúscula.")
  .regex(/[a-z]/, "A password deve incluir uma minúscula.")
  .regex(/[0-9]/, "A password deve incluir um número.");

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200)
});

export const userRoleSchema = z.enum(userRoles);
export const userStatusSchema = z.enum(userStatuses);
export const verifiedTypeSchema = z.enum(verifiedTypes);

export const adminUsersFilterSchema = z.object({
  query: z.string().trim().optional(),
  role: userRoleSchema.optional(),
  status: userStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100)
});

export const updateAdminUserSchema = z.object({
  role: userRoleSchema.optional(),
  status: userStatusSchema.optional(),
  verifiedType: verifiedTypeSchema.nullable().optional(),
  isTrusted: z.boolean().optional(),
  note: z.string().trim().max(300).optional()
});
