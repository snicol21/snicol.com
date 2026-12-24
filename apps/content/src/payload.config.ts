import path from "node:path";
import { fileURLToPath } from "node:url";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { BlocksFeature, CodeBlock, lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { pageIcons } from "@snicol/ui/site-icons";
import { siteOrigin } from "@snicol/ui/site-title";
import { buildConfig } from "payload";
import sharp from "sharp";
import { databaseSettings } from "./db";
import { ApiKeys } from "./collections/ApiKeys";
import { Media } from "./collections/Media";
import { Journal, Notes } from "./collections/private-writing";
import { Pages } from "./collections/Pages";
import { Posts } from "./collections/Posts";
import { Projects } from "./collections/Projects";
import { Til } from "./collections/Til";
import { Users } from "./collections/Users";
import { Now } from "./globals/Now";
import { Resume } from "./globals/Resume";
import { Uses } from "./globals/Uses";
import { proxyPreviewOrigin } from "../../../scripts/preview-host";
import {
  seedDemoContent,
  seedNowGlobal,
  seedPagesCollection,
  seedProjectsCollection,
  seedResumeGlobal,
  seedUsesGlobal,
} from "./seed";
import { shouldSeedContent } from "./seed-policy";
import { ensureViewPostColumnHook } from "./view-post-column";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const database = databaseSettings(process.env);

function allowedOrigins(env: NodeJS.ProcessEnv): string[] {
  const origins = new Set<string>([siteOrigin]);
  if (env.VERCEL_URL) origins.add(`https://${env.VERCEL_URL}`);
  if (env.VERCEL_BRANCH_URL) origins.add(`https://${env.VERCEL_BRANCH_URL}`);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) origins.add(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  if (env.NODE_ENV !== "production") {
    origins.add("http://localhost:3002");
    origins.add("http://localhost:3004");
    origins.add("http://127.0.0.1:3002");
    origins.add("http://127.0.0.1:3004");
  }
  const proxyOrigin = proxyPreviewOrigin(env);
  if (proxyOrigin) origins.add(proxyOrigin);
  return [...origins];
}

const secret = process.env.PAYLOAD_SECRET?.trim();
if (!secret) throw new Error("PAYLOAD_SECRET is required");

const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
const origins = allowedOrigins(process.env);

export default buildConfig({
  i18n: {
    translations: {
      en: {
        general: {
          dashboard: "CMS",
        },
      },
    },
  },
  admin: {
    components: {
      afterLogin: ["/admin/login-fallback#CmsLoginFallback"],
      beforeDashboard: ["/admin/intro#CmsIntro"],
      views: {
        account: {
          Component: "/admin/account#CmsAccountView",
        },
        logout: {
          Component: "/admin/sign-out#CmsLogoutView",
        },
      },
      graphics: {
        Icon: "/admin/graphics#CmsIcon",
        Logo: "/admin/graphics#CmsLogo",
      },
      logout: {
        Button: "/admin/sign-out#CmsSignOut",
      },
      Nav: "/admin/collection-nav#CmsNav",
      providers: ["/admin/site-theme-sync#SiteThemeSync", "/admin/cms-shell#CmsShell"],
    },
    importMap: {
      baseDir: path.resolve(dirname),
      importMapFile: path.resolve(dirname, "app/(payload)/cms/importMap.js"),
    },
    meta: {
      defaultOGImageType: "off",
      icons: pageIcons("cms"),
      openGraph: {
        siteName: "snicol.com",
      },
      robots: {
        follow: false,
        index: false,
      },
      titleSuffix: "| snicol.com",
    },
    theme: "all",
    user: Users.slug,
  },
  collections: [Users, Media, Posts, Projects, Pages, Notes, Journal, Til, ApiKeys],
  globals: [Now, Uses, Resume],
  cors: origins,
  csrf: origins,
  db: postgresAdapter({
    migrationDir: path.resolve(dirname, "migrations"),
    pool: { connectionString: database.connectionString },
    push: database.push,
  }),
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [...defaultFeatures, BlocksFeature({ blocks: [CodeBlock()] })],
  }),
  graphQL: {
    disable: true,
  },
  onInit: async (payload) => {
    ensureViewPostColumnHook(payload);
    await seedNowGlobal(payload);
    await seedUsesGlobal(payload);
    await seedResumeGlobal(payload);
    await seedProjectsCollection(payload);
    await seedPagesCollection(payload);
    if (!shouldSeedContent(process.env)) return;
    await seedDemoContent(payload);
  },
  // Always register. Without the client handler in the import map, the admin provider
  // drops the dashboard whenever a token enables uploads.
  // alwaysInsertFields keeps prefix and _objectKey on media when the token is unset.
  // Production selects _objectKey as soon as the token enables the adapter. A migration
  // created without those fields leaves the column missing, and every media read 500s.
  plugins: [
    vercelBlobStorage({
      alwaysInsertFields: true,
      clientUploads: true,
      collections: { media: true },
      enabled: Boolean(blobToken),
      token: blobToken,
    }),
  ],
  routes: {
    admin: "/cms",
    api: "/cms/api",
  },
  secret,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
});
