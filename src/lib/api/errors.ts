import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
    public readonly headers?: Record<string, string>
  ) {
    super(message);
  }
}

export function notFound(message = "Recurso não encontrado"): never {
  throw new ApiError(404, message);
}

export function badRequest(message: string, details?: unknown): never {
  throw new ApiError(400, message, details);
}

export function conflict(message: string, details?: unknown): never {
  throw new ApiError(409, message, details);
}

export function unauthorized(message = "Acesso admin não autorizado"): never {
  throw new ApiError(401, message);
}

export function forbidden(message = "Sem permissão"): never {
  throw new ApiError(403, message);
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status, headers: error.headers }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Pedido inválido", details: error.flatten() },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return NextResponse.json(
      { error: "Erro de base de dados", code: error.code },
      { status: 400 }
    );
  }

  console.error(error);

  return NextResponse.json(
    { error: "Erro interno do servidor" },
    { status: 500 }
  );
}
