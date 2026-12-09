import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionConfig } from "payload";
import { adminOnly, canEditPosts, canUpdatePosts, mediaReadAccess } from "../access";
import { revalidateBlogTags } from "../revalidate-blog";

const revalidateBlogAfterMediaChange: CollectionAfterChangeHook = ({ doc }) => {
  revalidateBlogTags();
  return doc;
};

const revalidateBlogAfterMediaDelete: CollectionAfterDeleteHook = () => {
  revalidateBlogTags();
};

const mediaDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../media");

export const Media: CollectionConfig = {
  slug: "media",
  admin: {
    components: {
      Description: "/admin/document#CmsDocumentHeader",
      views: {
        list: {
          Component: "/admin/collection-list#CmsCollectionList",
        },
      },
    },
  },
  access: {
    create: ({ req }) => canEditPosts(req.user),
    delete: ({ req }) => adminOnly(req.user),
    read: (args) => mediaReadAccess(args),
    update: ({ req }) => canUpdatePosts(req.user),
  },
  hooks: {
    afterChange: [revalidateBlogAfterMediaChange],
    afterDelete: [revalidateBlogAfterMediaDelete],
  },
  upload: {
    mimeTypes: ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"],
    staticDir: mediaDir,
  },
  fields: [{ name: "alt", type: "text", required: true }],
};
