import { cookies } from "next/headers";
import { cache } from "react";
import { sessionCookieName } from "@snicol/auth/session";
import { userForSession } from "./auth/strategy";
import { getContentPayload } from "./posts";
import { toPrivateEntry, type PrivateCollection, type PrivateEntry } from "./private-entry";

const contentUser = cache(async () => {
  const payload = await getContentPayload();
  const token = (await cookies()).get(sessionCookieName)?.value;
  if (!token) return { payload, user: null };
  const user = await userForSession(payload, `${sessionCookieName}=${token}`);
  return { payload, user };
});

export const listPrivateEntries = cache(async (collection: PrivateCollection): Promise<PrivateEntry[]> => {
  const { payload, user } = await contentUser();
  if (!user) return [];
  const result = await payload.find({
    collection,
    depth: 1,
    limit: 100,
    overrideAccess: false,
    sort: "-updatedAt",
    user,
  });
  return result.docs.flatMap((doc) => {
    const entry = toPrivateEntry(doc);
    return entry ? [entry] : [];
  });
});

export const privateEntryBySlug = cache(async (
  collection: PrivateCollection,
  slug: string,
): Promise<PrivateEntry | undefined> => {
  const { payload, user } = await contentUser();
  if (!user) return undefined;
  const result = await payload.find({
    collection,
    depth: 1,
    limit: 1,
    overrideAccess: false,
    sort: "-updatedAt",
    user,
    where: { slug: { equals: slug } },
  });
  const doc = result.docs[0];
  return doc ? toPrivateEntry(doc) : undefined;
});
