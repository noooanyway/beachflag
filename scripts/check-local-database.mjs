import "dotenv/config";
try {
  const url = new URL(process.env.DATABASE_URL);
  if (!["postgresql:", "postgres:"].includes(url.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) process.exit(1);
} catch { process.exit(1); }
