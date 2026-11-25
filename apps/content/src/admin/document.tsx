"use client";

import { useConfig, useDocumentInfo } from "@payloadcms/ui";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value;
  if (value && typeof value === "object" && "en" in value && typeof value.en === "string" && value.en.trim()) {
    return value.en;
  }
  return undefined;
}

export function CmsDocumentHeader() {
  const { id, collectionSlug, initialData } = useDocumentInfo();
  const { getEntityConfig } = useConfig();
  // List views also receive this Description slot. They have no document provider, so stay on the list header.
  if (!collectionSlug) return null;
  const collectionConfig = getEntityConfig({ collectionSlug });
  const plural = textOf(collectionConfig?.labels?.plural) ?? "CMS";
  const useAsTitle = collectionConfig?.admin?.useAsTitle;
  const named =
    textOf(initialData?.[useAsTitle ?? ""]) ??
    textOf(initialData?.filename) ??
    textOf(initialData?.title) ??
    textOf(initialData?.name);
  const title = id ? named ?? "Untitled" : "New";

  return (
    <SitePageHeader
      breadcrumb={[
        { href: "/cms", label: "CMS" },
        { href: `/cms/collections/${collectionSlug}`, label: plural },
        { label: title },
      ]}
      title={title}
    />
  );
}
