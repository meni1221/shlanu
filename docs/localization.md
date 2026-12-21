# Localization

Shlanu is Hebrew-first and fully usable in eight languages. No paid
translation service is used; dictionaries live in the repo.

## Supported languages

| Code | Language | Direction | Format locale | Dictionary |
| --- | --- | --- | --- | --- |
| `he` | עברית (source, default) | RTL | `he-IL` | source strings in code |
| `en` | English | LTR | `en-GB` | `apps/web/src/lib/i18n/translations/` |
| `es` | Español | LTR | `es-ES` | `apps/web/src/lib/i18n/locales/es.ts` |
| `fr` | Français | LTR | `fr-FR` | `apps/web/src/lib/i18n/locales/fr.ts` |
| `de` | Deutsch | LTR | `de-DE` | `apps/web/src/lib/i18n/locales/de.ts` |
| `ar` | العربية | RTL | `ar-EG` | `apps/web/src/lib/i18n/locales/ar.ts` |
| `ru` | Русский | LTR | `ru-RU` | `apps/web/src/lib/i18n/locales/ru.ts` |
| `pt-BR` | Português (Brasil) | LTR | `pt-BR` | `apps/web/src/lib/i18n/locales/pt-BR.ts` |

Users pick a language in **Settings → Profile → Language**, or from the
language picker on the public screens before signing up. The choice is
saved on the account (`preferredLocale`), as the family default
(`defaultLocale`), and in `localStorage` (`shlanu:locale`) for the next
visit. Switching reloads the app so every string, direction and
date/number/currency formatter agrees.

## Architecture

- Gettext-style: the Hebrew source string is the key, `t('משימות')`.
  Fallback chain per string: active locale → English → Hebrew source, so a
  missing entry degrades to one label, never a broken screen.
- `apps/web/src/lib/locale.ts` owns the supported list, native labels,
  RTL set (`he`, `ar`), format locales and `normalizeLocale`
  (`pt`/`pt-PT` → `pt-BR`, unknown → `he`).
- API field names and database values stay language-independent;
  `preferredLocale`/`defaultLocale` accept exactly the eight codes above
  (DTO validation). Server messages are Hebrew; the client maps known
  messages through the active dictionary (`translateServerMessage`), with
  English pattern fallbacks for messages embedding values.
- MCP tool names and schemas are stable and language-independent; tool
  descriptions are English, and agents answer in the user's language.
- SEO: one canonical URL serves every language (in-app switch), so
  `hreflang` alternates in `index.html`, `useSeo` and `sitemap.xml` name
  all eight languages for that URL.

## Coverage and tests

Every dictionary covers 100% of the 1,149 English keys with matching
`{0}`/`{name}` placeholders. `i18n.spec.ts` enforces key parity and
placeholder parity for all six new locales; `locale.spec.ts` enforces
normalization, the RTL set and `lang`/`dir` application.

## Glossary (household terms)

Family/household, tasks, calendar, shopping list, budget, baby tracking
and partner invite are translated consistently per language in the
dictionaries; brand names (Shlanu/שלנו), URLs and code samples are never
translated.

## Manual review still recommended

The six new dictionaries were produced without a paid service and are
complete, but a native-speaker pass is recommended before marketing in
each language — especially the legal texts (privacy/terms), which are
translated for usability and do not replace the Hebrew originals.
