import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { Media } from "../collections/Media";
import { Journal, Notes } from "../collections/private-writing";
import { Posts } from "../collections/Posts";
import { Users } from "../collections/Users";

const require = createRequire(import.meta.url);
const nextDir = dirname(dirname(dirname(require.resolve("@payloadcms/next/views"))));
const payloadRequire = createRequire(require.resolve("payload"));

async function loadExport(relativePath: string, exportName: string, prelude: string) {
  const source = await readFile(join(nextDir, relativePath), "utf8");
  const body = source
    .replace(/^import .*$/gm, "")
    .replace(/export const /g, "const ")
    .replace(/export function /g, "function ")
    .replace(/export \{[^}]+\};?/g, "");
  return new Function(`${prelude}\n${body}\nreturn ${exportName};`)();
}

test("document views keep Edit, Versions, and API, and versions renders the table", async () => {
  for (const collection of [Posts, Media, Users, Notes, Journal]) {
    assert.equal(collection.admin?.components?.views?.edit, undefined, collection.slug);
    assert.equal(collection.admin?.components?.Description, "/admin/document#CmsDocumentHeader", collection.slug);
  }

  const getTabs = await loadExport(
    "dist/elements/DocumentHeader/Tabs/tabs/index.js",
    "getTabs",
    "const VersionsPill = function VersionsPill() {};",
  );
  const getDocumentView = await loadExport(
    "dist/views/Document/getDocumentView.js",
    "getDocumentView",
    `
      const DefaultAPIView = function APIView() {};
      const DefaultEditView = function EditView() {};
      const UnauthorizedViewWithGutter = function Unauthorized() {};
      const DefaultVersionView = function VersionView() {};
      const DefaultVersionsView = function VersionsView() {};
      const getCustomDocumentViewByKey = (views, customViewKey) =>
        typeof views?.edit?.[customViewKey] === "object" && "Component" in views.edit[customViewKey]
          ? views.edit[customViewKey].Component
          : null;
      const getCustomViewByRoute = () => ({});
    `,
  );
  const { en } = await import(pathToFileURL(payloadRequire.resolve("@payloadcms/translations/languages/en")).href);
  const translate = (key: string) => {
    const [group, name] = key.split(":");
    const value = en.translations?.[group]?.[name];
    assert.equal(typeof value, "string", key);
    return value as string;
  };
  const tabs = getTabs({ collectionConfig: Posts }).filter(
    (entry: { tab: { condition?: (args: unknown) => boolean } }) => {
      const condition = entry.tab.condition;
      return (
        !condition ||
        condition({
          collectionConfig: Posts,
          config: { routes: { admin: "/cms" } },
          permissions: { collections: { posts: { readVersions: true } } },
        })
      );
    },
  );
  const labels = tabs.map((entry: { tab: { label: string | ((args: { t: (key: string) => string }) => string) } }) =>
    typeof entry.tab.label === "function" ? entry.tab.label({ t: translate }) : entry.tab.label,
  );
  assert.deepEqual(labels, ["Edit", "Versions", "API"]);
  const versionsTab = tabs.find(
    (entry: { viewPath: string; tab: { Pill_Component?: unknown } }) => entry.viewPath === "/versions",
  );
  assert.equal(versionsTab?.tab.Pill_Component.name, "VersionsPill");

  const shared = {
    collectionConfig: Posts,
    config: { routes: { admin: "/cms" } },
    docPermissions: { read: true, readVersions: true },
  };
  const versions = getDocumentView({ ...shared, routeSegments: ["collections", "posts", "1", "versions"] });
  const api = getDocumentView({ ...shared, routeSegments: ["collections", "posts", "1", "api"] });
  assert.equal(versions.View?.name, "VersionsView");
  assert.equal(api.View?.name, "APIView");
  const versionsClient = await readFile(join(nextDir, "dist/views/Versions/index.client.js"), "utf8");
  const apiClient = await readFile(join(nextDir, "dist/views/API/index.client.js"), "utf8");
  assert.match(versionsClient, /jsx\(Table/);
  assert.match(apiClient, /query-inspector/);

  const list = await readFile(new URL("./collection-list.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(list, /\{Description\}/);
  assert.match(list, /isInDrawer && collectionConfig \? \([\s\S]*<ListHeader/);
  assert.match(list, /actions=\{headerActions\}/);
  assert.match(list, /\{desktopSelection\}\s*\{createNew\}/);
  assert.match(list, /<PageControls collectionConfig=\{collectionConfig\} \/>/);
  assert.doesNotMatch(list, /AfterPageControls=/);
  assert.match(list, /snicol-cms-list-end[\s\S]*<PageControls collectionConfig=\{collectionConfig\} \/>[\s\S]*__list-selection/);
  const header = await readFile(new URL("./document.tsx", import.meta.url), "utf8");
  assert.match(header, /editDepth > 1/);
});
