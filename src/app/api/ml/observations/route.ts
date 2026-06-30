import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { createMLObservation } from "@/lib/db/ml-observations";

export async function POST(request: Request) {
  try {
    const result = await createMLObservation(await request.json());

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
