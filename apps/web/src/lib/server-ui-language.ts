import { cookies } from "next/headers";
import { normalizeUiLanguage } from "@/lib/ui-language";

export async function getRequestUiLanguage() {
  const cookieStore = await cookies();
  const authCookie = cookieStore.get("echoa.auth");
  const apiBaseUrl = process.env.ECHOA_API_URL;
  if (!authCookie || !apiBaseUrl) return "pt-BR" as const;

  try {
    const response = await fetch(new URL("/api/v1/me", apiBaseUrl), {
      headers: { cookie: `${authCookie.name}=${authCookie.value}` },
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) return "pt-BR" as const;
    const profile = await response.json() as { preferredUiLanguage?: unknown };
    return normalizeUiLanguage(profile.preferredUiLanguage);
  } catch {
    return "pt-BR" as const;
  }
}
