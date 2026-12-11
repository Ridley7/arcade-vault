import { Suspense } from "react";
import { CatalogStatus } from "../components/CatalogStatus";
import { Library } from "../components/Library";
import { loadCatalog } from "../lib/catalog";

export default function JuegosPage() {
  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>
      <Suspense fallback={<LibraryStatus status="loading" />}>
        <CatalogLibrary />
      </Suspense>
    </div>
  );
}

async function CatalogLibrary() {
  const games = await loadCatalog();
  if (!games) return <LibraryStatus status="error" />;
  if (games.length === 0) return <LibraryStatus status="empty" />;
  return <Library games={games} />;
}

function LibraryStatus({ status }: { status: "loading" | "error" | "empty" }) {
  return (
    <div className="av-grid">
      <CatalogStatus status={status} />
    </div>
  );
}
