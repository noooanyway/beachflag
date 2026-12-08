import { z } from "zod";

export const beachPageSchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).catch(1),
  pageSize: z.coerce.number().int().min(1).max(100).catch(50),
  query: z.string().trim().max(120).catch(""),
  status: z.enum(["all", "active", "inactive"]).catch("all")
});

export function beachPagination(input: unknown, total: number) {
  const filters = beachPageSchema.parse(input);
  const pages = Math.max(1, Math.ceil(total / filters.pageSize));
  const page = Math.min(filters.page, pages);
  return { ...filters, page, pages, total, skip: (page - 1) * filters.pageSize };
}
