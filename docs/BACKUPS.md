# גיבויי מסד נתונים

גיבוי יומי מוצפן של מסד הנתונים בפרודקשן (Issue #25). כל לילה ב-02:15 UTC
רץ workflow בשם **Database backup** ב-GitHub Actions: הוא מריץ `pg_dump`,
מוודא שהקובץ קריא, מצפין אותו עם [age](https://age-encryption.org) למפתח
ציבורי, ושומר את הקובץ המוצפן כ-artifact ל-30 יום.

המפתח הפרטי שיכול לפענח **לא** נמצא ב-GitHub. גם אם מישהו מוריד artifact,
בלי המפתח הפרטי הוא לא יכול לקרוא כלום.

## הגדרה חד-פעמית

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
