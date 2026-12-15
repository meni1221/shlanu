# Legal documents

The approved Hebrew texts behind the two public pages:

| File | Page |
|------|------|
| `accessibility-statement.docx` | `/accessibility` — הצהרת נגישות |
| `privacy-policy.docx` | `/privacy` — מדיניות פרטיות |

The pages themselves are React components (`apps/web/src/pages/`), because a
document inside a page keeps the site's navigation, typography and accessibility
panel. These files are the source of truth: when the wording changes, the
document is updated first and the component follows.

Both are Word files because they are also sent to people who ask for them by
email, and because the accessibility statement is a published declaration that
is kept as a single approved copy.

The logo masters live in `docs/brand/`; the sizes the site actually loads are in
`apps/web/public/`.
