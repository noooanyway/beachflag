import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { pathToFileURL } from "node:url";

const beaches = [
  {
    name: "Carcavelos",
    slug: "carcavelos",
    municipality: "Cascais",
    country: "Portugal",
    latitude: 38.6796,
    longitude: -9.3376,
    hasLifeguard: true
  },
  {
    name: "Costa da Caparica",
    slug: "costa-da-caparica",
    municipality: "Almada",
    country: "Portugal",
    latitude: 38.6447,
    longitude: -9.2356,
    hasLifeguard: true
  },
  {
    name: "Guincho",
    slug: "guincho",
    municipality: "Cascais",
    country: "Portugal",
    latitude: 38.7313,
    longitude: -9.4722,
    hasLifeguard: true
  },
  {
    name: "Nazaré",
    slug: "nazare",
    municipality: "Nazaré",
    country: "Portugal",
    latitude: 39.6029,
    longitude: -9.0718,
    hasLifeguard: true
  },
  {
    name: "Matosinhos",
    slug: "matosinhos",
    municipality: "Matosinhos",
    country: "Portugal",
    latitude: 41.1756,
    longitude: -8.6922,
    hasLifeguard: true
  }
];

export async function seedDevelopment(prisma: PrismaClient) {
  if (process.env.NODE_ENV === "production") throw new Error("O seed de demonstração não pode ser executado em produção.");
  for (const beach of beaches) {
    await prisma.beach.upsert({
      where: { slug: beach.slug },
      update: {},
      create: { ...beach, waterCategory: "coastal" }
    });
  }

  const passwordHash = await hashPassword("DevPassword123!");
  const users = [
    {
      email: "admin@example.com",
      displayName: "Admin BeachFlag",
      role: "admin",
      isTrusted: true
    },
    {
      email: "moderator@example.com",
      displayName: "Moderador BeachFlag",
      role: "moderator",
      isTrusted: true
    },
    {
      email: "trusted@example.com",
      displayName: "Utilizador Confiável",
      role: "trusted_user",
      isTrusted: true
    },
    {
      email: "lifeguard@example.com",
      displayName: "Nadador-salvador Dev",
      role: "lifeguard",
      verifiedType: "lifeguard",
      isTrusted: true
    },
    {
      email: "user@example.com",
      displayName: "Utilizador Dev",
      role: "normal_user",
      isTrusted: false
    }
  ] as const;

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        verifiedType: "verifiedType" in user ? user.verifiedType : null,
        status: "active",
        isTrusted: user.isTrusted,
        passwordHash
      }
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  seedDevelopment(prisma)
    .catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Erro no seed."); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
