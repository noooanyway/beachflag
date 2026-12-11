"use client";

import { useState } from "react";
import { CameraPreview } from "./camera-preview";

interface PublicCamera {
  id: string; name: string; provider: string | null; sourcePageUrl: string | null;
  canPlay: boolean; associationReviewed: boolean;
}

export function BeachCameras({ beachId, cameras }: { beachId: string; cameras: PublicCamera[] }) {
  const [selectedId, setSelectedId] = useState(cameras[0]?.id ?? "");
  const selected = cameras.find((camera) => camera.id === selectedId) ?? cameras[0];
  return <section id="camaras" className="grid gap-4 rounded-xl border border-ocean-100 bg-white p-5 shadow-sm sm:p-6">
    <div><h2 className="text-2xl font-semibold text-ocean-900">Câmaras da praia</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Consulta o aspeto da praia. Uma imagem não confirma a segurança do banho nem a bandeira atual.</p></div>
    {!selected ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Ainda não existe uma câmara associada a esta praia para consulta pública.</p> : <>
      {cameras.length > 1 && <label className="grid gap-2 text-sm font-medium">Escolher câmara<select className="h-11 rounded border px-3" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>{cameras.map((camera) => <option key={camera.id} value={camera.id}>{camera.name}</option>)}</select></label>}
      <div><h3 className="font-semibold text-ocean-900">{selected.name}</h3><p className="text-sm text-slate-600">{selected.provider ?? "Fornecedor não indicado"}</p></div>
      {selected.canPlay ? <CameraPreview key={selected.id} cameraId={selected.id} publicBeachId={beachId} sourcePageUrl={selected.sourcePageUrl} usagePermission="allowed" observation={null} /> : <div className="grid gap-3 rounded-lg bg-ocean-50 p-4 text-sm leading-6 text-slate-700">
        <p>Consulta disponível na página do fornecedor. O leitor nesta aplicação aguarda revisão e autorização de visualização pública.</p>
        {!selected.associationReviewed && <p>Associação à praia em revisão: confirma o local indicado pelo fornecedor.</p>}
        {selected.sourcePageUrl && <a className="w-fit rounded-md bg-ocean-700 px-4 py-2 font-semibold text-white" href={selected.sourcePageUrl} target="_blank" rel="noreferrer">Ver câmara no fornecedor ↗</a>}
      </div>}
    </>}
  </section>;
}
