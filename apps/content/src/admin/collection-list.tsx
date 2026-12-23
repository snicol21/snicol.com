"use client";

import {
  Button,
  Gutter,
  ListControls,
  ListHeader,
  ListSelection,
  PageControls,
  RelationshipProvider,
  SelectMany,
  SelectionProvider,
  TableColumnsProvider,
  useConfig,
  useListDrawerContext,
  useListQuery,
  useModal,
  useStepNav,
  useTranslation,
  useWindowInfo,
} from "@payloadcms/ui";
import { NoListResults } from "@payloadcms/ui/elements/NoListResults";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { formatFilesize } from "payload/shared";
import type { ListViewClientProps } from "payload";
import { Fragment, useEffect, useMemo, useRef, type ReactNode } from "react";
import { enhanceListCards } from "./list-cards";

const baseClass = "collection-list";

function isRow(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function rowTitle(row: Record<string, unknown>, field: string): string {
  const value = row[field];
  if (typeof value === "string" && value.trim().length > 0) return value.trim();
  for (const key of ["filename", "title", "name", "email"]) {
    const fallback = row[key];
    if (typeof fallback === "string" && fallback.trim().length > 0) return fallback.trim();
  }
  return "row";
}

function useRowSelectNames(field: string, canDelete: boolean, grouped: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { data } = useListQuery();
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const docs = data?.docs ?? [];
    let frame = 0;
    // Payload's checkbox commits aria-label="" again after hydration. The name has to be put back.
    const apply = () => {
      for (const row of root.querySelectorAll("tbody tr")) {
        if (!(row instanceof HTMLTableRowElement)) continue;
        const input = row.querySelector(".cell-_select input");
        if (!(input instanceof HTMLInputElement)) continue;
        const doc = docs.find((item) => isRow(item) && String(item.id) === row.dataset.id);
        const linkText = row.querySelector("td[data-card-title] a, td a")?.textContent?.replace(/\s+/g, " ").trim();
        const title = isRow(doc) ? rowTitle(doc, field) : linkText && linkText.length > 0 ? linkText : "row";
        const name = `Select ${title}`;
        if (input.getAttribute("aria-label") !== name) input.setAttribute("aria-label", name);
      }
      enhanceListCards(root, { titleField: field, canDelete, grouped });
    };
    apply();
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    });
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-label"] });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [canDelete, data, field, grouped]);
  return rootRef;
}

function textOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim().length > 0) return value;
  if (value && typeof value === "object" && "en" in value && typeof value.en === "string" && value.en.trim()) {
    return value.en;
  }
  return undefined;
}

export function CmsCollectionList(props: ListViewClientProps) {
  const {
    AfterList,
    AfterListTable,
    beforeActions,
    BeforeList,
    BeforeListTable,
    collectionSlug,
    columnState,
    disableBulkDelete,
    disableBulkEdit,
    disableQueryPresets,
    enableRowSelections,
    hasCreatePermission: hasCreatePermissionFromProps,
    hasDeletePermission,
    hasTrashPermission,
    listMenuItems,
    newDocumentURL,
    queryPreset,
    queryPresetPermissions,
    renderedFilters,
    resolvedFilterOptions,
    Table,
    viewType,
  } = props;
  const { allowCreate, createNewDrawerSlug, isInDrawer, onBulkSelect } = useListDrawerContext();
  const hasCreatePermission =
    allowCreate !== undefined ? allowCreate && hasCreatePermissionFromProps : hasCreatePermissionFromProps;
  const { getEntityConfig } = useConfig();
  const { data, isGroupingBy } = useListQuery();
  const { openModal } = useModal();
  const collectionConfig = getEntityConfig({ collectionSlug });
  const isUploadCollection = Boolean(collectionConfig?.upload);
  const { i18n, t } = useTranslation();
  const { setStepNav } = useStepNav();
  const {
    breakpoints: { s: smallBreak },
  } = useWindowInfo();
  const plural = textOf(collectionConfig?.labels?.plural) ?? collectionSlug;
  const singular = textOf(collectionConfig?.labels?.singular) ?? plural;
  const canDelete = hasDeletePermission === true && disableBulkDelete !== true;
  const listRef = useRowSelectNames(collectionConfig?.admin?.useAsTitle ?? "id", canDelete, Boolean(isGroupingBy));
  const docs = useMemo(() => {
    const rows = data?.docs ?? [];
    if (!isUploadCollection) return rows;
    return rows.map((doc) => ({
      ...doc,
      filesize: formatFilesize(typeof doc.filesize === "number" ? doc.filesize : 0),
    }));
  }, [data?.docs, isUploadCollection]);

  useEffect(() => {
    if (isInDrawer || !collectionConfig) return;
    setStepNav([{ label: plural }]);
  }, [collectionConfig, isInDrawer, plural, setStepNav]);

  const bulkSelect: ReactNode[] | undefined =
    enableRowSelections && typeof onBulkSelect === "function"
      ? [
          ...(beforeActions ?? []),
          <SelectMany key="select-many" onClick={onBulkSelect} />,
        ]
      : beforeActions;

  const createNew =
    hasCreatePermission && viewType !== "trash" && !isInDrawer ? (
      <Button
        aria-label={t("general:createNewLabel", { label: singular })}
        buttonStyle="pill"
        el="link"
        size="small"
        to={newDocumentURL}
      >
        {t("general:createNew")}
      </Button>
    ) : null;

  const desktopSelection =
    !smallBreak && !isGroupingBy && collectionConfig ? (
      <ListSelection
        collectionConfig={collectionConfig}
        disableBulkDelete={disableBulkDelete}
        disableBulkEdit={disableBulkEdit}
        hasDeletePermission={hasDeletePermission}
        hasTrashPermission={hasTrashPermission}
        label={plural}
        showSelectAllAcrossPages={!isGroupingBy}
        viewType={viewType}
      />
    ) : null;

  const headerActions =
    desktopSelection || createNew ? (
      <>
        {desktopSelection}
        {createNew}
      </>
    ) : null;

  return (
    <Fragment>
      <TableColumnsProvider collectionSlug={collectionSlug} columnState={columnState}>
        <div className={`${baseClass} ${baseClass}--${collectionSlug}`} ref={listRef}>
          <SelectionProvider docs={docs} totalDocs={data?.totalDocs ?? 0}>
            {isInDrawer ? null : (
              <SitePageHeader
                actions={headerActions}
                breadcrumb={crumbTrail({ label: plural }, [routeCrumb("/cms", "ancestor")])}
                label={pageHeaderLabel("/cms")}
                leading={<PageHeaderMark path="/cms" />}
                title={plural}
              />
            )}
            {BeforeList}
            <Gutter className={`${baseClass}__wrap`} left={false} right={false}>
              {isInDrawer && collectionConfig ? (
                <ListHeader
                  collectionConfig={collectionConfig}
                  hasCreatePermission={hasCreatePermission}
                  i18n={i18n}
                  isBulkUploadEnabled={false}
                  newDocumentURL={newDocumentURL}
                  openBulkUpload={() => undefined}
                  smallBreak={smallBreak}
                />
              ) : null}
              {isInDrawer ? desktopSelection : null}
              <ListControls
                beforeActions={bulkSelect}
                collectionConfig={collectionConfig}
                collectionSlug={collectionSlug}
                disableQueryPresets={collectionConfig?.enableQueryPresets !== true || disableQueryPresets}
                listMenuItems={listMenuItems}
                queryPreset={queryPreset}
                queryPresetPermissions={queryPresetPermissions}
                renderedFilters={renderedFilters}
                resolvedFilterOptions={resolvedFilterOptions}
              />
              {BeforeListTable}
              {docs.length > 0 ? (
                <div className={`${baseClass}__tables`}>
                  <RelationshipProvider>{Table}</RelationshipProvider>
                </div>
              ) : (
                <NoListResults
                  Actions={
                    hasCreatePermission && newDocumentURL && viewType !== "trash"
                      ? [
                          isInDrawer ? (
                            <Button
                              key="create"
                              buttonStyle="pill"
                              el="button"
                              onClick={() => {
                                if (createNewDrawerSlug) openModal(createNewDrawerSlug);
                              }}
                              size="small"
                            >
                              {t("general:createNewLabel", { label: singular })}
                            </Button>
                          ) : (
                            <Button key="create" buttonStyle="pill" el="link" size="small" to={newDocumentURL}>
                              {t("general:createNew")}
                            </Button>
                          ),
                        ]
                      : []
                  }
                  Message={
                    viewType === "trash" ? (
                      <p>{t("general:noTrashResults", { label: plural })}</p>
                    ) : (
                      <Fragment>
                        <h3>{t("general:noResultsFound")}</h3>
                        <p>{t("general:noResultsDescription")}</p>
                      </Fragment>
                    )
                  }
                />
              )}
              {AfterListTable}
              {docs.length > 0 && !isGroupingBy && collectionConfig ? (
                smallBreak ? (
                  <div className="snicol-cms-list-end">
                    <PageControls collectionConfig={collectionConfig} />
                    <div className={`${baseClass}__list-selection`}>
                      <ListSelection
                        collectionConfig={collectionConfig}
                        disableBulkDelete={disableBulkDelete}
                        disableBulkEdit={disableBulkEdit}
                        label={plural}
                        showSelectAllAcrossPages={!isGroupingBy}
                        viewType={viewType}
                      />
                      <div className={`${baseClass}__list-selection-actions`}>{bulkSelect}</div>
                    </div>
                  </div>
                ) : (
                  <PageControls collectionConfig={collectionConfig} />
                )
              ) : null}
            </Gutter>
            {AfterList}
          </SelectionProvider>
        </div>
      </TableColumnsProvider>
    </Fragment>
  );
}
