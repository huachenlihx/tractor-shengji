import type { Locale } from "@/lib/types";
import { fallbackLocale } from "@/lib/types";
import en from "./messages/en.json";
import zhHansCN from "./messages/zh-Hans-CN.json";
import zhHantTW from "./messages/zh-Hant-TW.json";

// ─── Add new languages here (and to `locales` in lib/types.ts) ───────────────
export const messages: Record<Locale, unknown> = {
  en,
  "zh-Hans-CN": zhHansCN,
  "zh-Hant-TW": zhHantTW,
};

export type Vars = Record<string, string | number>;

const resolve = (source: unknown, key: string): unknown =>
  key
    .split(".")
    .reduce<unknown>(
      (o, k) =>
        o && typeof o === "object"
          ? (o as Record<string, unknown>)[k]
          : undefined,
      source,
    );

/** Pure translate function (usable in server components too). Falls back to English, then to the key. */
export function translate(locale: Locale, key: string, vars?: Vars): string {
  let value = resolve(messages[locale], key);
  if (typeof value !== "string") value = resolve(messages[fallbackLocale], key);
  let result = typeof value === "string" ? value : key;
  if (vars)
    for (const [k, v] of Object.entries(vars))
      result = result.replace(new RegExp(`\\{${k}\\}`, "g"), () => String(v));
  return result;
}
