"use client";

import { useEffect, useRef } from "react";

function SignOutForm({ submit }: { readonly submit?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (submit) form.current?.requestSubmit();
  }, [submit]);
  return (
    <form ref={form} className="snicol-cms-sign-out" action="/logout" method="post">
      <button type="submit">Sign out</button>
    </form>
  );
}

export function CmsSignOut() {
  return <SignOutForm />;
}

/** Payload's /cms/logout view. The same POST clears the site session and the Payload token. */
export function CmsLogoutView() {
  return <SignOutForm submit />;
}
