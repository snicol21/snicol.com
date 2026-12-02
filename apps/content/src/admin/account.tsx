import { notFound } from "next/navigation";
import { docAccessOperation, type AdminViewServerProps } from "payload";
import { formatAdminURL } from "payload/shared";
import { DefaultEditView, DocumentInfoProvider, EditDepthProvider, HydrateAuthProvider } from "@payloadcms/ui";
import { hasSavePermission, isEditing } from "@payloadcms/ui/shared";
import { buildFormState } from "@payloadcms/ui/utilities/buildFormState";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";

export async function CmsAccountView({ initPageResult, user }: AdminViewServerProps) {
  const { locale, permissions, req } = initPageResult;
  const payload = req.payload;
  if (payload.config.admin.user !== "users" || user?.id === undefined || !req.user) notFound();
  const collection = payload.collections.users;
  const data = await payload.findByID({
    collection: "users",
    depth: 0,
    id: user.id,
    overrideAccess: false,
    req,
    user: req.user,
  });
  const docPermissions = await docAccessOperation({
    collection,
    data,
    id: user.id,
    req,
  });
  const canSave = hasSavePermission({
    collectionSlug: "users",
    docPermissions,
    isEditing: isEditing({ collectionSlug: "users", id: user.id }),
  });
  const { state: formState } = await buildFormState({
    id: user.id,
    collectionSlug: "users",
    data,
    docPermissions,
    docPreferences: { fields: {} },
    locale: locale?.code,
    operation: "update",
    renderAllFields: true,
    req,
    schemaPath: "users",
    skipValidation: true,
    user,
  });
  const name = typeof data.name === "string" && data.name.length > 0 ? data.name : "Account";
  const canDelete = "delete" in docPermissions && Boolean(docPermissions.delete);

  return (
    <DocumentInfoProvider
      apiURL={formatAdminURL({
        apiRoute: payload.config.routes.api,
        path: `/users/${user.id}`,
      })}
      collectionSlug="users"
      currentEditor={req.user}
      docPermissions={docPermissions}
      hasDeletePermission={canDelete}
      hasPublishedDoc={false}
      hasPublishPermission={false}
      hasSavePermission={canSave}
      hasTrashPermission={false}
      id={user.id}
      initialData={data}
      initialState={formState}
      isEditing
      isLocked={false}
      lastUpdateTime={0}
      mostRecentVersionIsAutosaved={false}
      unpublishedVersionCount={0}
      versionCount={0}
    >
      <SitePageHeader
        breadcrumb={crumbTrail({ label: name }, [routeCrumb("/cms", "ancestor")])}
        label={pageHeaderLabel("/cms")}
        leading={<PageHeaderMark path="/cms" />}
        title={name}
      />
      <HydrateAuthProvider permissions={permissions} />
      <EditDepthProvider>
        <DefaultEditView documentSubViewType="default" formState={formState} viewType="account" />
      </EditDepthProvider>
    </DocumentInfoProvider>
  );
}
