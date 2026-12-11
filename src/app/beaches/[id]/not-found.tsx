import Link from "next/link";
import { SafetyDisclaimer } from "@/components/safety-disclaimer";

export default function BeachNotFound() {
  return <main className="mx-auto grid max-w-3xl gap-5 px-6 py-10">
    <h1 className="text-3xl font-bold text-ocean-900">Praia indisponível</h1>
    <p>Esta praia não está disponível na consulta pública. Consulta as praias do litoral e de estuário.</p>
    <Link className="text-ocean-800 underline" href="/">Voltar às praias</Link>
    <SafetyDisclaimer />
  </main>;
}
