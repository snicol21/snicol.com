"use client";

import { useDocumentInfo } from "@payloadcms/ui";
import { useEffect, useState } from "react";
import { publishedSlug, ViewPostLink } from "./view-post";

export function ViewPostEditorLink() {
  const { hasPublishedDoc, id, initialData } = useDocumentInfo();
  const immediate = publishedSlug(initialData);
  const [slug, setSlug] = useState(immediate);

  useEffect(() => {
    if (immediate || !hasPublishedDoc || id == null) return;
    const controller = new AbortController();
    void fetch(`/cms/api/posts/${id}?depth=0&draft=false`, {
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
      .then((next) => {
        if (!controller.signal.aborted) setSlug(next);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [hasPublishedDoc, id, immediate]);

  return <ViewPostLink slug={immediate ?? slug} />;
}
