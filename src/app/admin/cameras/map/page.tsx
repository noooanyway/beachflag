import { AdminShell } from "@/components/admin/admin-shell";
import { AdminCameraMapExplorer } from "@/components/admin/admin-camera-map-explorer";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { prisma } from "@/lib/db/prisma";
import manifest from "@/data/camera-sources.json";
import { buildCameraMapItems } from "@/domain/cameras/map";

export const dynamic = "force-dynamic";
export default async function CameraMapPage() {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const cameras = authorized ? await prisma.camera.findMany({ include: { beach: true, _count: { select: { snapshots: true } },
    mlObservations: { orderBy: { observedAt: "desc" }, take: 1, select: { flagColor: true, confidence: true, observedAt: true, rawPayload: true } },
  }, orderBy: { name: "asc" } }) : [];
  return <AdminShell authorized={authorized} title="Mapa de câmaras" description="Fontes registadas e descobertas, com origem das coordenadas e revisão de cada localização.">
    {authorized && <AdminCameraMapExplorer items={buildCameraMapItems(cameras, manifest.sources)} />}
  </AdminShell>;
}
