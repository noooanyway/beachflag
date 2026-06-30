import { unauthorized } from "@/lib/api/errors";
import { isAdminRequestAuthorized } from "./auth";

export async function requireAdminRequest(request: Request) {
  if (!(await isAdminRequestAuthorized(request))) {
    unauthorized();
  }
}
