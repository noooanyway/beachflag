import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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

async function main() {
  for (const beach of beaches) {
    await prisma.beach.upsert({
      where: { slug: beach.slug },
      update: beach,
      create: beach
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
