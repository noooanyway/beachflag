import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { cameraAssociationExclusion, normalizeCameraName } from "@/domain/cameras/discovery";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { cameraDiscovery, getCameraDiscoveryCatalogue } from "@/lib/db/camera-discovery";
import reviews from "@/data/camera-source-reviews.json";
import { cameraProviderLink } from "@/domain/cameras/feed";

export const dynamic = "force-dynamic";

export default async function CameraDiscoveryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const params = await searchParams;
  const query = typeof params.query === "string" ? params.query.slice(0, 120) : "";
  const pendingOnly = params.status !== "all";
  const result = authorized ? await getCameraDiscoveryCatalogue().catch(() => null) : null;
  const rows = result?.rows.filter((row) => (!pendingOnly || !row.existing) && row.search.includes(normalizeCameraName(query))) ?? [];
  return <AdminShell authorized={authorized} title="Fontes encontradas" description="Câmaras descobertas nos catálogos públicos. Associa as fontes à praia e revê a transmissão antes de recolher amostras para ML.">
    {!result ? <ErrorState description={authorized ? "Não foi possível cruzar as fontes com as praias." : "Inicia sessão como administrador para consultar as fontes."} /> : <div className="grid gap-5">
      <Link className="text-ocean-700 underline" href="/admin/cameras">Voltar ao catálogo de câmaras</Link>
      <details className="rounded-lg border border-ocean-200 bg-white p-4">
        <summary className="cursor-pointer font-semibold text-ocean-900">Como rever uma associação, passo a passo</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>Pesquisa a fonte e escolhe «Ver no mapa e abrir leitor».</li>
          <li>Compara o enquadramento com o mapa e confirma a praia, o concelho e a zona. Os pontos e as sugestões são referências; se houver dúvida entre duas praias, mantém por associar.</li>
          <li>Escolhe «Associar praia e rever fonte» e seleciona a praia correta.</li>
          <li>Marca «Em análise» e regista nas notas o que confirmaste e o que falta confirmar.</li>
          <li>Sem bandeira nesta época, mantém a visibilidade «Por verificar» e a autorização «Por confirmar» quando não existirem provas. Deixa a captura desativada.</li>
          <li>Guarda e confirma os dados no detalhe. Uma associação guardada não equivale a fonte validada nem ativa deteção ML.</li>
        </ol>
      </details>
      <div className="grid gap-3 sm:grid-cols-3">
        <p className="rounded-lg border bg-white p-4"><strong className="block text-2xl">{result.rows.length}</strong> páginas de câmaras encontradas</p>
        <p className="rounded-lg border bg-white p-4"><strong className="block text-2xl">{result.coveredBeaches} / {result.totalBeaches}</strong> praias com fontes registadas</p>
        <p className="rounded-lg border bg-white p-4"><strong className="block text-2xl">{result.validatedBeaches}</strong> praias com fontes validadas</p>
      </div>
      <p className="text-sm text-slate-600">Pesquisa feita em {new Date(cameraDiscovery.discoveredAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}. Uma página encontrada não confirma emissão em direto, bandeira visível ou autorização para análise. Algumas fontes são panorâmicas ou locais sem praia balnear.</p>
      <div className="flex flex-wrap gap-4 text-sm">{cameraDiscovery.indexes.map((index) => <a className="text-ocean-700 underline" key={index.url} href={index.url} target="_blank" rel="noreferrer">{new URL(index.url).hostname} · {index.count}</a>)}</div>
      <form className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4" role="search">
        <label className="grid flex-1 gap-1 text-sm">Pesquisar fontes<input className="h-10 rounded border px-3" name="query" maxLength={120} defaultValue={query} /></label>
        <label className="grid gap-1 text-sm">Associação<select className="h-10 rounded border px-3" name="status" defaultValue={pendingOnly ? "pending" : "all"}><option value="pending">Por associar</option><option value="all">Todas as fontes</option></select></label>
        <button className="h-10 rounded bg-ocean-700 px-4 text-sm text-white">Filtrar fontes</button>
      </form>
      <p className="text-sm text-slate-600">{rows.length} fontes nesta seleção.</p>
      <div className="grid gap-3">{rows.map(({ source, existing, match, suggestions }) => <article key={source.sourcePageUrl} className="grid gap-2 rounded-lg border bg-white p-4">
        <h2 className="font-semibold text-ocean-900">{source.name}</h2>
        {cameraAssociationExclusion(source.sourcePageUrl) && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900">Associação automática bloqueada: {cameraAssociationExclusion(source.sourcePageUrl)!.reason}</p>}
        <p className="text-sm text-slate-600">{source.provider} · {source.region || "Região por confirmar"}</p>
        <a className="w-fit text-sm text-ocean-700 underline" href={cameraProviderLink(source.sourcePageUrl)!} target="_blank" rel="noreferrer">Abrir câmara no fornecedor</a>
        <Link className="w-fit text-sm font-semibold text-ocean-700 underline" href={`/admin/cameras/map?source=${encodeURIComponent(source.sourcePageUrl)}#camera-map-detail`}>Ver no mapa e abrir leitor</Link>
        {reviews.filter((review) => review.sourcePageUrl === source.sourcePageUrl).map((review) => <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" key={review.checkedOn}>Verificação de {review.checkedOn}: {review.result}</p>)}
        {existing ? <Link className="text-sm font-semibold text-ocean-700 underline" href={`/admin/cameras/${existing.id}`}>Rever câmara registada</Link> : <>
          <p className="text-sm text-slate-600">{match ? `Correspondência por nome e localização: ${match.name} (${match.municipality}).` : "Associação por confirmar. As sugestões de proximidade não comprovam o enquadramento da câmara."}</p>
          {!match && suggestions.length > 0 && <p className="text-sm text-slate-500">Sugestões: {suggestions.map(({ beach, distance }) => `${beach.name} (${beach.municipality}${distance === null ? "" : `, ${Math.round(distance)} m`})`).join(" · ")}</p>}
          <Link className="w-fit rounded border border-ocean-700 px-3 py-2 text-sm font-semibold text-ocean-700" href={`/admin/cameras/new?source=${encodeURIComponent(source.sourcePageUrl)}`}>Associar praia e rever fonte</Link>
        </>}
      </article>)}</div>
    </div>}
  </AdminShell>;
}
