"use client";

import { useEffect, useState } from "react";

export function isPayloadAdmin(body: unknown): boolean {
  if (typeof body !== "object" || body === null || !("user" in body)) return false;
  const { user } = body;
  if (typeof user !== "object" || user === null || !("roles" in user)) return false;
  const { roles } = user;
  if (!Array.isArray(roles)) return false;
  return roles.some((role) => role === "admin");
}

export function EditPostLink({ id }: { readonly id: number }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    void fetch("/cms/api/users/me", {
      cache: "no-store",
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          await response.body?.cancel();
          return false;
        }
        const body: unknown = await response.json();
        return isPayloadAdmin(body);
      })
      .then((admin) => {
        if (active && admin) setVisible(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  if (!visible) return null;
  return (
    <a className="blog-edit" href={`/cms/collections/posts/${id}`}>
      <svg className="blog-edit-icon" viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M11.2 2.4 13.6 4.8 5.2 13.2 2.2 13.8 2.8 10.8 11.2 2.4Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M9.6 4 12 6.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      Edit
    </a>
  );
}
