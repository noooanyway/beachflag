interface ErrorStateProps {
  title?: string;
  description: string;
}

export function ErrorState({
  title = "Não foi possível carregar os dados",
  description
}: ErrorStateProps) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-950">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-2 text-sm leading-6">{description}</p>
    </div>
  );
}
