"use client";

import { useEffect, useState } from "react";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const unpublishedLabel = "Not published yet";

export function publishedSlug(doc: unknown): string | undefined {
  if (typeof doc !== "object" || doc === null) return undefined;
  if (!("_status" in doc) || doc._status !== "published") return undefined;
  if (!("slug" in doc) || typeof doc.slug !== "string" || !slugPattern.test(doc.slug)) return undefined;
  return doc.slug;
}

export function ViewPostLink({ slug }: { readonly slug: string | undefined }) {
  if (slug) {
    return (
      <a className="snicol-cms-view-post" href={`/blog/${slug}`}>
        View post
      </a>
    );
  }
  return (
    <a className="snicol-cms-view-post" role="link" aria-disabled="true" title={unpublishedLabel}>
      View post
    </a>
  );
}

type ListViewTarget =
  | { readonly kind: "live"; readonly slug: string }
  | { readonly kind: "lookup"; readonly id: number }
  | { readonly kind: "unpublished" };

function rowId(row: unknown): number | undefined {
  if (typeof row !== "object" || row === null || !("id" in row)) return undefined;
  const { id } = row;
  if (typeof id !== "number" || !Number.isInteger(id)) return undefined;
  return id;
}

export function listViewTarget(row: unknown): ListViewTarget {
  const slug = publishedSlug(row);
  if (slug) return { kind: "live", slug };
  if (typeof row === "object" && row !== null && "_displayStatus" in row && row._displayStatus === "changed") {
    const id = rowId(row);
    if (id !== undefined) return { kind: "lookup", id };
  }
  return { kind: "unpublished" };
}

export function ViewPostCell({ rowData }: { readonly rowData?: unknown }) {
  const target = listViewTarget(rowData);
  const lookupId = target.kind === "lookup" ? target.id : undefined;
  const [lookedUp, setLookedUp] = useState<string | undefined>();

  useEffect(() => {
    if (lookupId === undefined) return;
    const controller = new AbortController();
    void fetch(`/cms/api/posts/${lookupId}?depth=0&draft=false`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          await response.body?.cancel();
          return undefined;
        }
        const body: unknown = await response.json();
        return publishedSlug(body);
      })
      .then((slug) => {
        if (!controller.signal.aborted) setLookedUp(slug);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [lookupId]);

  const slug = target.kind === "live" ? target.slug : target.kind === "lookup" ? lookedUp : undefined;
  return <ViewPostLink slug={slug} />;
}
