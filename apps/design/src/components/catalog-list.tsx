import Link from "next/link";
import type { CatalogEntry } from "@/content/catalog";

const STATUS_LABEL: Record<CatalogEntry["status"], string> = {
  stable: "Stable",
  beta: "Beta",
  experimental: "Experimental",
};

export function CatalogList({ entries }: { entries: readonly CatalogEntry[] }) {
  return (
    <div className="catalog-list">
      {entries.map((entry) => (
        <Link className="catalog-row snicol-lift snicol-card" href={`/catalog/${entry.slug}`} key={entry.slug}>
          <div>
            <p className="catalog-row-title">{entry.title}</p>
            <p className="catalog-row-summary">{entry.summary}</p>
          </div>
          <span className="text-xs text-muted-foreground">{STATUS_LABEL[entry.status]}</span>
        </Link>
      ))}
    </div>
  );
}
