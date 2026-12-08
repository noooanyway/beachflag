import { describe, expect, it } from "vitest";
import { beachPagination } from "@/domain/admin/beach-pagination";
describe("bounded beach pagination", () => {
  it("defaults and bounds malformed parameters", () => {
    expect(beachPagination({ page: "-10", pageSize: "9999", status: "bad" }, 766)).toMatchObject({ page: 1, pageSize: 50, pages: 16, skip: 0, status: "all" });
  });
  it("clamps the requested page after filters reduce the results", () => {
    expect(beachPagination({ page: 20, pageSize: 50, query: "  Faro " }, 51)).toMatchObject({ page: 2, pages: 2, query: "Faro", skip: 50 });
    expect(beachPagination({}, 0)).toMatchObject({ page: 1, pages: 1, skip: 0 });
  });
});
