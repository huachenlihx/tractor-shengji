"use client";
import { usePathname } from "next/navigation";
import { getLocaleFromPathname } from "@/lib/locale-utils";

/**
 * Sets <html lang> from the URL. Only one root layout can render <html> in a static export,
 * so the language is read on the client; suppressHydrationWarning covers the server/client lang difference.
 */
export default function HtmlWrapper({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  const locale = getLocaleFromPathname(usePathname());
  return (
    <html lang={locale} dir="ltr" suppressHydrationWarning>
      {children}
    </html>
  );
}
