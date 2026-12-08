import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import nodemailer from "nodemailer";
import { ApiError } from "@/lib/api/errors";

export function accountMailConfiguration() {
  const origin = new URL(process.env.APP_URL || "http://localhost:3000");
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
    (process.env.NODE_ENV === "production" && origin.protocol !== "https:")) {
    throw new ApiError(503, "A configuração de email está indisponível.");
  }
  if (!process.env.SMTP_HOST && process.env.NODE_ENV === "production") {
    throw new ApiError(503, "O envio de emails ainda não está configurado.");
  }
  if (process.env.SMTP_HOST && !process.env.MAIL_FROM) {
    throw new ApiError(503, "O remetente de email ainda não está configurado.");
  }
  return origin.origin;
}

export async function sendAccountMail(input: { to: string; subject: string; text: string }) {
  accountMailConfiguration();
  if (!process.env.SMTP_HOST) {
    const directory = path.resolve(".local/mail");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(input, null, 2), { mode: 0o600 });
    return;
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: true,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
    disableFileAccess: true, disableUrlAccess: true
  });
  await transporter.sendMail({ from: process.env.MAIL_FROM, ...input });
}
