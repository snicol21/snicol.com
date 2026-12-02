"use client";

import { useId } from "react";
import type { CheckboxFieldClientComponent, UIFieldClientComponent } from "payload";
import { useField, useOperation } from "@payloadcms/ui";
import { apiKeyPermissionCatalog, apiKeyPermissionsIntro, offForNewKey } from "../api-key-permissions";

function collectionLabel(name: string): string {
  if (name.startsWith("blog")) return "Blog";
  if (name.startsWith("note")) return "Notes";
  if (name.startsWith("journal")) return "Journal";
  return "Permission";
}

export const ApiKeyPermissionsIntro: UIFieldClientComponent = () => {
  const headingId = useId();
  return (
    <div className="snicol-cms-api-key-permissions" role="region" aria-labelledby={headingId}>
      <h2 className="snicol-cms-api-key-label" id={headingId}>
        Permissions
      </h2>
      <p className="snicol-cms-api-key-permission-note">{apiKeyPermissionsIntro}</p>
    </div>
  );
};

export const ApiKeyPermissionCollection: UIFieldClientComponent = ({ field }) => {
  const label = typeof field.label === "string" ? field.label : "Permissions";
  const divided = field.name !== "blogPermissions";
  const className = divided
    ? "snicol-cms-api-key-label snicol-cms-api-key-permission-collection"
    : "snicol-cms-api-key-label snicol-cms-api-key-permission-collection snicol-cms-api-key-permission-collection--first";
  return <h3 className={className}>{label}</h3>;
};

export const ApiKeyPermissionField: CheckboxFieldClientComponent = ({ field, path }) => {
  const { setValue, value } = useField<boolean>({ path });
  const operation = useOperation();
  const base = typeof field.admin?.description === "string" ? field.admin.description : "";
  const startsOff = apiKeyPermissionCatalog.some((group) =>
    group.fields.some((item) => item.name === field.name && item.defaultValue === false),
  );
  const description = operation === "create" && startsOff && base.length > 0 ? `${base} ${offForNewKey}` : base;
  const label = typeof field.label === "string" ? field.label : "Permission";
  const fallback = apiKeyPermissionCatalog.some((group) => group.fields.some((item) => item.name === field.name && item.defaultValue));
  const checked = typeof value === "boolean" ? value : fallback;
  const inputId = useId();
  const noteId = useId();
  const accessibleName = `${collectionLabel(field.name)} ${label}`;
  return (
    <div className="snicol-cms-api-key-permission">
      <label className="snicol-cms-api-key-permission-label">
        <span className="snicol-cms-api-key-permission-control">
          <input
            id={inputId}
            type="checkbox"
            checked={checked}
            aria-label={accessibleName}
            aria-describedby={description.length > 0 ? noteId : undefined}
            onChange={(event) => setValue(event.target.checked)}
          />
          <span>{label}</span>
        </span>
        {description.length > 0 ? (
          <span className="snicol-cms-api-key-permission-note" id={noteId}>
            {description}
          </span>
        ) : null}
      </label>
    </div>
  );
};
