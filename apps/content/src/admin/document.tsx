"use client";

import { useConfig, useDocumentInfo, useEditDepth } from "@payloadcms/ui";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { ViewPostEditorLink } from "./view-post-editor";

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value;
  if (value && typeof value === "object" && "en" in value && typeof value.en === "string" && value.en.trim()) {
    return value.en;
  }
  return undefined;
}

export function CmsDocumentHeader() {
  const editDepth = useEditDepth();
  const { id, collectionSlug, initialData } = useDocumentInfo();
  const { getEntityConfig } = useConfig();
  // List views have no document. A drawer is a nested edit view, so the page header stays on the page.
  if (editDepth > 1 || !collectionSlug) return null;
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
      breadcrumb={crumbTrail({ label: title }, [
        routeCrumb("/cms", "ancestor"),
        { href: `/cms/collections/${collectionSlug}`, label: plural },
      ])}
      actions={collectionSlug === "posts" ? <ViewPostEditorLink /> : undefined}
      label={pageHeaderLabel("/cms")}
      leading={<PageHeaderMark path="/cms" />}
      title={title}
    />
  );
}
