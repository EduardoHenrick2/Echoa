import { cache } from "react";
import { cookies } from "next/headers";
import { echoaUpstream } from "@/lib/echoa-upstream.server";
import { normalizeUiLanguage } from "@/lib/ui-language";

export const getRequestUiLanguage = cache(async () => {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("echoa.auth");
  if (!authCookie) return "pt-BR" as const;
  const upstream = echoaUpstream("/api/v1/me", { cookie: `${authCookie.name}=${authCookie.value}` });
  if (!upstream) return "pt-BR" as const;

  try {
    const response = await fetch(upstream.url, {
      headers: upstream.headers,
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) return "pt-BR" as const;
    const profile = await response.json() as { preferredUiLanguage?: unknown };
    return normalizeUiLanguage(profile.preferredUiLanguage);
  } catch {
    return "pt-BR" as const;
  }
});
