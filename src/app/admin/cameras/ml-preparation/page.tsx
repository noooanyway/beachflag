import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { prisma } from "@/lib/db/prisma";
import shortlist from "@/data/ml-camera-shortlist.json";
import { CAMERA_PERMISSION_LABELS, CAMERA_VISIBILITY_LABELS } from "@/domain/cameras/catalogue";

export const dynamic = "force-dynamic";
export default async function MLPreparationPage() {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const cameras = authorized ? await prisma.camera.findMany({
    where: { sourcePageUrl: { in: shortlist.map((source) => source.sourcePageUrl) } },
    include: { beach: true, _count: { select: { snapshots: true } } },
  }) : [];
  return <AdminShell authorized={authorized} title="Preparação de câmaras para ML" description="Cinco fontes candidatas para rever em conjunto. Nenhuma seleção confirma emissão em direto, bandeira visível ou autorização para análise.">
    <section className="rounded-lg border bg-white p-5 text-sm leading-6">
      <h2 className="text-lg font-semibold">Antes de recolher imagens</h2>
      <ol className="ml-5 list-decimal">
        <li>Abrir a fonte de dia e confirmar praia, mastro, tamanho da bandeira e movimentos da câmara.</li>
        <li>Confirmar utilização das imagens e registar nas notas quem autorizou, âmbito e data.</li>
        <li>Carregar uma amostra autorizada, marcar a zona da bandeira (ROI) e classificar a cor observada no histórico de snapshots.</li>
        <li>Se não houver bandeira ou qualidade suficiente, manter desconhecida e procurar outra fonte.</li>
      </ol>
      <p className="mt-3">Não há recolha automática nem modelo real ligado. A disponibilidade técnica é verificada manualmente no leitor; não prova a atualidade da imagem. Regras e formato de ROI: docs/ML_HANDOFF.md.</p>
    </section>
    <div className="grid gap-4 md:grid-cols-2">{shortlist.map((source) => {
      const camera = cameras.find((item) => item.sourcePageUrl === source.sourcePageUrl);
      return <article className="grid gap-3 rounded-lg border bg-white p-5" key={source.sourcePageUrl}>
        <h2 className="text-lg font-semibold">{source.name}</h2><p className="text-sm">{source.reason}</p>
        {camera ? <p className="text-sm">Praia associada: {camera.beach.name}<br />Bandeira: {CAMERA_VISIBILITY_LABELS[camera.flagVisibility]}<br />Utilização: {CAMERA_PERMISSION_LABELS[camera.usagePermission]}<br />Amostras: {camera._count.snapshots} · ROI: {camera.roiMetadata ? "Configurada — rever formato e enquadramento" : "Por definir"}</p> : <p className="text-sm">Por importar ou associar nesta instalação. Usa o catálogo de fontes e confirma a praia.</p>}
        <div className="flex flex-wrap gap-3 text-sm text-ocean-800 underline">
          <a href={source.sourcePageUrl} target="_blank" rel="noreferrer">Abrir no fornecedor</a>
          <Link href={camera ? `/admin/cameras/${camera.id}` : `/admin/cameras/discovery?query=${encodeURIComponent(source.name.split(" — ")[0].replace(" HD", ""))}`}>{camera ? "Rever câmara e amostras" : "Procurar no catálogo"}</Link>
        </div>
      </article>;
    })}</div>
  </AdminShell>;
}
