import Link from "next/link";

export function AdminNav() {
  return (
    <nav className="flex flex-wrap gap-2 border-b border-ocean-100 pb-4">
      <AdminLink href="/admin">Dashboard</AdminLink>
      <AdminLink href="/admin/reports">Reports</AdminLink>
      <AdminLink href="/admin/photo-evidence">Fotos</AdminLink>
      <AdminLink href="/admin/cameras">Câmaras</AdminLink>
      <AdminLink href="/admin/moderation">Moderação</AdminLink>
      <AdminLink href="/admin/conflicts">Conflitos</AdminLink>
      <AdminLink href="/admin/beaches">Praias</AdminLink>
      <AdminLink href="/admin/users">Utilizadores</AdminLink>
      <AdminLink href="/">UI pública</AdminLink>
    </nav>
  );
}

function AdminLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      className="rounded-md border border-ocean-100 bg-white px-3 py-2 text-sm font-medium text-ocean-800 transition hover:border-ocean-300 hover:bg-ocean-50"
      href={href}
    >
      {children}
    </Link>
  );
}
