"use server";

import { authenticate } from "@snicol/auth/http";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

function textField(value: FormDataEntryValue | null): string | null {
  return typeof value === "string" ? value : null;
}

export async function signIn(formData: FormData): Promise<void> {
  const headerList = await headers();
  const result = await authenticate({
    password: textField(formData.get("password")) ?? "",
    identifier: textField(formData.get("identifier")),
    handle: textField(formData.get("handle")),
    next: textField(formData.get("next")),
    forwardedFor: headerList.get("x-forwarded-for"),
    realIp: headerList.get("x-real-ip"),
    userAgent: headerList.get("user-agent"),
  });
  if (result.kind === "accepted") {
    const jar = await cookies();
    jar.set(result.cookie.name, result.cookie.value, result.cookie.options);
  }
  redirect(result.location);
}
