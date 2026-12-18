# גיבויי מסד נתונים

גיבוי יומי מוצפן של מסד הנתונים בפרודקשן (Issue #25). כל לילה ב-02:15 UTC
רץ workflow בשם **Database backup** ב-GitHub Actions: הוא מריץ `pg_dump`,
מוודא שהקובץ קריא, מצפין אותו עם [age](https://age-encryption.org) למפתח
ציבורי, ושומר את הקובץ המוצפן כ-artifact ל-30 יום.

המפתח הפרטי שיכול לפענח **לא** נמצא ב-GitHub. גם אם מישהו מוריד artifact,
בלי המפתח הפרטי הוא לא יכול לקרוא כלום.

## הגדרה חד-פעמית

> הערה: קובץ ה-workflow עצמו (`.github/workflows/backup.yml`) צריך להתווסף
> ידנית דרך ממשק GitHub, כי לאפליקציית Muse אין הרשאת workflows. התוכן
> המלא שלו נמצא בנספח בסוף המסמך — העתיקו אותו לקובץ חדש בנתיב הזה.


1. צרו זוג מפתחות age במחשב שלכם:

   ```bash
   age-keygen -o shlanu-backup-key.txt
   ```

   הפלט מציג את המפתח הציבורי (`age1...`). את הקובץ
   `shlanu-backup-key.txt` שמרו במקום בטוח מחוץ ל-GitHub (מנהל סיסמאות
   או כספת) — בלעדיו אי אפשר לשחזר.

2. ב-GitHub: **Settings → Secrets and variables → Actions** הוסיפו:

   | סוג | שם | ערך |
   |---|---|---|
   | Secret | `BACKUP_DATABASE_URL` | מחרוזת חיבור Session pooler או Direct מ-Supabase (Project Settings → Database → Connection string). לא Transaction pooler — `pg_dump` לא עובד איתו. |
   | Variable | `BACKUP_AGE_RECIPIENT` | המפתח הציבורי `age1...` מהשלב הקודם. |

3. הריצו ידנית פעם אחת: **Actions → Database backup → Run workflow**,
   וודאו שהריצה ירוקה ושה-artifact הועלה.

עד שההגדרה הושלמה, הריצה היומית נכשלת בכוונה עם הודעה ברורה, כדי שגיבוי
חסר לא יעבור בשקט.

## שחזור

1. הורידו artifact מהריצה הרצויה ב-Actions וחלצו את
   `shlanu-<תאריך>.dump.age` ואת קובץ ה-`.sha256` שלצידו.
2. שחזרו קודם למסד בדיקה נפרד, לא לפרודקשן:

   ```bash
   BACKUP_AGE_IDENTITY=/path/to/shlanu-backup-key.txt \
   RESTORE_DATABASE_URL=postgresql://...מסד-בדיקה... \
   bash scripts/restore-database.sh shlanu-20261218-021500.dump.age
   ```

   הסקריפט בודק checksum, מבקש להקליד את שם המארח לאישור, מפענח ומשחזר
   עם `--clean` (מחליף את תוכן מסד היעד).
3. ודאו שהנתונים שלמים: ספירת שורות בטבלאות מרכזיות וכניסה עם משתמש בדיקה.
4. רק אז, אם צריך, שחזרו לפרודקשן באותה דרך עם מחרוזת החיבור של פרודקשן.

דרישות מקומיות: `age` מותקן, ו-Docker (הסקריפט מריץ `pg_dump`/`pg_restore`
מתוך `postgres:17-alpine`). אם יש PostgreSQL מקומי, אפשר
`PG_DUMP_IMAGE=local`.

## בדיקת שחזור תקופתית

גיבוי שלא נבדק אינו גיבוי. פעם ברבעון: הורידו את ה-artifact האחרון, שחזרו
למסד בדיקה לפי השלבים למעלה, וודאו כניסה ונתונים. רשמו את תאריך הבדיקה כאן:

- טרם בוצעה בדיקת שחזור מלאה מ-artifact (הסקריפטים נבדקו מקומית על מסד
  בדיקה לפני המיזוג).

## נספח: תוכן `.github/workflows/backup.yml`

```yaml
name: Database backup

# Daily encrypted backup of the production database (issue #25).
# The dump is encrypted with age to a public key, so the private key that
# can restore it never lives in GitHub. See docs/BACKUPS.md.
#
# One-time setup (repository Settings -> Secrets and variables -> Actions):
#   Secret   BACKUP_DATABASE_URL   Supabase session/direct connection string
#   Variable BACKUP_AGE_RECIPIENT  age public key (age1...)
# Until both exist the scheduled run fails loudly instead of silently
# skipping, so a missing backup is noticed.

on:
  schedule:
    # 02:15 UTC daily, after the Israeli night has quieted down.
    - cron: '15 2 * * *'
  workflow_dispatch:

concurrency:
  group: database-backup
  cancel-in-progress: false

permissions:
  contents: read

jobs:
  backup:
    name: Encrypted pg_dump
    runs-on: ubuntu-latest
    env:
      BACKUP_DATABASE_URL: ${{ secrets.BACKUP_DATABASE_URL }}
      BACKUP_AGE_RECIPIENT: ${{ vars.BACKUP_AGE_RECIPIENT }}
    steps:
      - name: Check backup configuration
        run: |
          missing=0
          if [ -z "$BACKUP_DATABASE_URL" ]; then
            echo "::error::Secret BACKUP_DATABASE_URL is not set. See docs/BACKUPS.md."
            missing=1
          fi
          if [ -z "$BACKUP_AGE_RECIPIENT" ]; then
            echo "::error::Variable BACKUP_AGE_RECIPIENT is not set. See docs/BACKUPS.md."
            missing=1
          fi
          exit "$missing"

      - name: Checkout
        uses: actions/checkout@v4

      - name: Install age
        run: sudo apt-get update -qq && sudo apt-get install -y -qq age

      - name: Dump, verify and encrypt
        run: BACKUP_OUTPUT_DIR=backup-out bash scripts/backup-database.sh

      - name: Upload encrypted backup
        uses: actions/upload-artifact@v4
        with:
          name: shlanu-db-backup-${{ github.run_id }}
          path: backup-out/
          # 30 daily restore points; GitHub caps artifact retention at 90.
          retention-days: 30
          if-no-files-found: error
```
