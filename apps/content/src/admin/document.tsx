"use client";

import { DefaultEditView, useConfig, useDocumentInfo } from "@payloadcms/ui";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import type { DocumentViewClientProps } from "payload";

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value;
  if (value && typeof value === "object" && "en" in value && typeof value.en === "string" && value.en.trim()) {
    return value.en;
  }
  return undefined;
}

export function CmsDocumentView(props: DocumentViewClientProps) {
  const { id, collectionSlug, initialData } = useDocumentInfo();
  const { getEntityConfig } = useConfig();
  const collectionConfig = collectionSlug ? getEntityConfig({ collectionSlug }) : undefined;
  const plural = textOf(collectionConfig?.labels?.plural) ?? "CMS";
  const useAsTitle = collectionConfig?.admin?.useAsTitle;
  const named =
    textOf(initialData?.[useAsTitle ?? ""]) ??
    textOf(initialData?.filename) ??
    textOf(initialData?.title) ??
    textOf(initialData?.name);
  const title = id ? named ?? "Untitled" : "New";
  const listHref = collectionSlug ? `/cms/collections/${collectionSlug}` : "/cms";

  return (
    <>
      <SitePageHeader
        breadcrumb={[
          { href: "/cms", label: "CMS" },
          { href: listHref, label: plural },
          { label: title },
        ]}
        title={title}
      />
      <DefaultEditView {...props} />
    </>
  );
}
