# שלנו — מדריך פריסה לפרודקשן

## סקירה כללית

מדריך זה מסביר כיצד לפרוס את שלנו לסביבת פרודקשן באופן מאובטח ואמין.

## שתי אפשרויות פריסה

| רכיב | Cloudflare + Render (מומלץ) | Docker Compose |
| --- | --- | --- |
| אתר הווב (React) | Cloudflare Workers + Assets | nginx בקונטיינר |
| ה-API (NestJS) | שירות Node חיצוני (Render / Railway / Fly / VPS) | קונטיינר `api` |
| מסד נתונים | PostgreSQL מנוהל (Supabase) | PostgreSQL בקונטיינר או Supabase |

ה-API הוא תהליך Node ארוך־טווח עם Prisma ו-Socket.IO, ולכן **אינו יכול לרוץ על
Cloudflare Workers**. הפריסה המומלצת משאירה את הווב על Cloudflare, ואת ה-API על
שירות Node. ה-Worker משמש כפרוקסי ל-`/api/*` ול-`/socket.io/*`, כך שהדפדפן ממשיך
לעבוד מול מקור אחד (origin אחד): קוקיית ה-`session` נשארת first-party ובדיקת ה-CSRF
ממשיכה להתאים.

### CI

`.github/workflows/ci.yml` רץ על כל push ו-PR ל-`master`: lint, בדיקת טיפוסים,
טסטים, build וטסטי e2e מול PostgreSQL בקונטיינר. אין צורך בסודות כדי שהוא יעבור.

## דרישות מקדימות

- Node.js 20+
- חשבון Supabase (חינמי)
- חשבון Render (חינמי) — או שירות Node אחר
- חשבון Cloudflare עם Workers
- דומיין (אופציונלי אך מומלץ)

## שלב 1: הכנת סביבה

### העתק קובץ הגדרות

```bash
cp apps/api/.env.production.example apps/api/.env.production
```

### עדכן ערכים בקובץ .env.production

ערוך את הקובץ והכנס ערכים אמיתיים. כל מפתח בקובץ נקרא על ידי הקוד — שרת
שמפתח חובה חסר בו או פגום לא יעלה, ויפרט בהודעת השגיאה איזה מפתח.

```env
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://app.shlanu.app
API_URL=https://api.shlanu.app

# Supabase: השתמשו ב-Session pooler (פורט 5432), לא ב-Transaction pooler.
DATABASE_URL="postgresql://postgres.PROJECT_REF:PASSWORD@REGION.pooler.supabase.com:5432/postgres"

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=300
AUTH_RATE_LIMIT_MAX_REQUESTS=20

LOG_LEVEL=warn
LOG_FORMAT=json

# שליחת דואר (קישורי איפוס סיסמה והזמנות למשפחה). מומלץ Resend: מפתח API אחד
# מעל HTTPS, בלי לפתוח פורטי SMTP. הכתובת ב-MAIL_FROM חייבת להיות מאומתת בחשבון.
# המערכת עולה גם בלי דואר, אבל אז לא נשלחים קישורי איפוס בפרודקשן — הבקשה
# נרשמת כשגיאה בלוג, וההזמנה מוצגת כקישור להעתקה.
RESEND_API_KEY=re_CHANGE_ME
MAIL_FROM="שלנו <no-reply@shlanu.app>"
# SMTP נשאר נתמך כגיבוי, ונמצא בשימוש רק כשאין RESEND_API_KEY.
# Cheapest basket (Israel): stores are discovered nationwide from the chains'
# official price-transparency Stores/PriceFull files by the user's rounded
# location; no configuration is needed. CHEAPEST_BASKET_STORES_JSON remains an
# optional manual override (JSON array with official PriceFull URLs).
# CHEAPEST_BASKET_STORES_JSON=[{"chain":"...","store":"...","address":"...","latitude":32.08,"longitude":34.83,"priceFileUrl":"https://.../PriceFull....gz"}]
# SMTP_HOST=smtp.example.com
# SMTP_PORT=587
# SMTP_SECURE=false
# SMTP_USER=shlanu
# SMTP_PASS=CHANGE_ME
# SMTP_FROM="שלנו <no-reply@shlanu.app>"

# התראות דחיפה (Web Push). צרו זוג לכל סביבה:
#   npx web-push generate-vapid-keys
# בלי הזוג השרת עולה, מדווח שההתראות כבויות ומסתיר את המתג בהגדרות.
VAPID_PUBLIC_KEY=CHANGE_ME
VAPID_PRIVATE_KEY=CHANGE_ME
VAPID_SUBJECT=mailto:no-reply@shlanu.app
```

המפתח הפרטי הוא סוד: מי שמחזיק בו יכול לשלוח התראות בשם האתר לכל מי שנרשם.
הוא נשמר רק במשתני הסביבה של השרת, ולא נכנס לריפו או ללקוח.

אם אין לא `RESEND_API_KEY` ולא `SMTP_HOST`, השרת עולה ומדפיס אזהרה. בסביבת
פיתוח קישור האיפוס נרשם ללוג כדי שאפשר יהיה להשלים את הזרימה בלי תיבת דואר;
בפרודקשן הוא **לא** נרשם — לוג אינו ערוץ פרטי, ומי שקורא אותו היה יכול להשתלט
על החשבון.

## שלב 2: מסד נתונים ב-Supabase

1. היכנסו ל-[supabase.com](https://supabase.com) וצרו פרויקט חדש. בחרו אזור
   קרוב לשרת ה-API (למשל `Frankfurt`), כי כל שאילתה חוצה יבשות.
2. שמרו את סיסמת מסד הנתונים שמוצגת ביצירת הפרויקט. אם אבדה — אפשר לאפס אותה
   תחת **Project Settings → Database → Reset database password**.
3. העתיקו את מחרוזת החיבור: **Project Settings → Database → Connection string →
   Session pooler**. היא נראית כך:

   ```
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
   ```

   זו הכתובת ל-`DATABASE_URL`. ה-API רץ כשירות ארוך־טווח, ולכן ה-session pooler
   מתאים לו יותר מה-transaction pooler, והוא גם מאפשר את שלב המיגרציה.

4. אם הסיסמה מכילה תווים מיוחדים (`@`, `#`, `:` וכו'), קודדו אותה ב-URL
   (`@` → `%40`). אי אפשר להעתיק מחרוזת לא מקודדת ולצפות שהיא תתפרש נכון.

### מיגרציות

הסכמה מוגדרת ב-`apps/api/prisma/schema.prisma`, והמיגרציה הראשונה נמצאת ב-
`apps/api/prisma/migrations`. הקונטיינר מריץ `prisma migrate deploy` **לפני**
שהוא מתחיל להאזין, כך שמסד נתונים ריק אצל Supabase מקבל את כל הטבלאות בעלייה
הראשונה, ואין צעד ידני חובה.

אם בוחרים להריץ את המיגרציה ידנית (למשל מול מסד מקומי):

```bash
DATABASE_URL="postgresql://..." npm run db:migrate -w apps/api
```

אל תריצו `prisma db push` על מסד פרודקשן — הוא משנה את הסכמה בלי לרשום מיגרציה,
ואז `migrate deploy` ייכשל על טבלאות קיימות (שגיאה `P3005`). אם זה כבר קרה,
בצעו baseline:

```bash
DATABASE_URL="postgresql://..." npx prisma migrate resolve --applied 20261214120000_init \
  --schema apps/api/prisma/schema.prisma
```

### נתוני דמו

```bash
DATABASE_URL="postgresql://..." SEED_DEMO_PASSWORD='<choose-a-password>' npm run db:seed
```

בפרודקשן אמיתי דלגו על הפקודה — היא יוצרת חשבונות דמו עם הסיסמה שתבחרו ב־`SEED_DEMO_PASSWORD`,
ומוחקת את כל הנתונים הקיימים לפני שהיא כותבת.

### מגבלות התוכנית החינמית

- פרויקט שלא מקבל תנועה במשך שבוע מושהה (paused). אחרי השהיה צריך להפעיל אותו
  ידנית מדשבורד Supabase, והנתונים נשמרים.
- אין גיבויים אוטומטיים בתוכנית החינמית; ראו "גיבוי מסד נתונים" בהמשך.

## שלב 3: פריסת ה-API ב-Render

הריפו כולל `render.yaml` (Blueprint), שמגדיר שירות Docker אחד מתוך
`apps/api/Dockerfile` עם בדיקת בריאות על `/health`.

1. ב-Render: **New → Blueprint**, חברו את הריפו ובחרו את הענף `master`.
2. Render קורא את `render.yaml` ומבקש את הערכים המסומנים `sync: false`:
   - `DATABASE_URL` — מחרוזת ה-Session pooler מ-Supabase.
   - `FRONTEND_URL` — כתובת האתר כפי שהדפדפן מגיע אליה (למשל
     `https://shlanu.workers.dev` או הדומיין שלכם).
   - `API_URL` — הכתובת הציבורית של ה-API (למשל `https://shlanu-api.onrender.com`).
     היא משמשת לבניית קישורי ההזמנה והאיפוס.
   - `RESEND_API_KEY` — או השאירו ריק והשלימו `SMTP_*` ידנית.
3. אשרו את ה-Blueprint. הבנייה מריצה `npm install` (כולל `prisma generate`),
   `nest build`, ובהרצה — `prisma migrate deploy` ואז `node dist/main`.

הערות:

- בתוכנית החינמית השירות נרדם אחרי כ-15 דקות ללא תנועה, והבקשה הראשונה שאחרי
  זה ממתינה לקור־סטארט של כ-50 שניות (ועוד כמה שניות למיגרציה). בדיקת
  `/health` של Render עצמה מעירה אותו.
- אם המיגרציה נכשלת, השירות לא עולה והלוג מציג את הודעת Prisma. הסיבה הנפוצה
  היא `DATABASE_URL` בפורט 6543 (transaction pooler) — DDL לא עובר דרכו. עברו
  לפורט 5432 של ה-session pooler.
- אין צורך לפתוח חשבון Supabase לחיבורים נכנסים: ה-pooler מקבל חיבורים מכל
  כתובת IP, להבדיל מחיבור ישיר (`db.<ref>.supabase.co`) שדורש IPv4 add-on או
  הרשאת רשת.

## שלב 4: פריסת הווב ל-Cloudflare

הפריסה בפועל רצה דרך **Cloudflare Workers Builds** המחובר לריפו: כל דחיפה
ל-`master` בונה ומפרסמת אוטומטית. תצורת ה-trigger (Production):

- Root directory: `/`
- Build command: `npm run build -w packages/shared-types && npm run build -w apps/web`
- Deploy command: `npx wrangler deploy --config apps/web/wrangler.jsonc`
- Build variable: `VITE_GOOGLE_CLIENT_ID` — ה-client ID הציבורי של Google;
  בלעדיו כפתור ההתחברות עם Google נעלם מהבנייה.

ה-Worker שומר את הסוד `API_ORIGIN` (כתובת ה-API ב-Render); פריסות Wrangler
אינן מוחקות סודות קיימים. בצד ה-API הגדירו `FRONTEND_URL` לכתובת ה-Worker,
אחרת בדיקת ה-CSRF תדחה בקשות שמשנות מצב.

ה-workflow `.github/workflows/deploy.yml` נשאר כנתיב חלופי בלבד ודורש את
הסודות `CLOUDFLARE_API_TOKEN` ו-`CLOUDFLARE_ACCOUNT_ID` ב-GitHub; הוא אינו
הנתיב הפעיל.

הערה על שמות: שירות ה-API החי ב-Render נקרא `shlanu`
(`https://shlanu.onrender.com`), בעוד `render.yaml` מגדיר שירות בשם
`shlanu-api` לפריסה חדשה מה-Blueprint. אין לשנות את שם השירות החי רק כדי
ליישר עם הקובץ.

### הסיכום היומי (תזמון בוורקר)

התראה אחת בבוקר לכל הורה: המשימות של היום, מה באיחור, האירועים ומועד ההאכלה
האחרון. התזמון יושב ב-Worker ולא ב-API, כי השירות ב-Render נרדם — טיימר בתוך
תהליך ישן אינו טיימר.

ה-Worker מוגדר עם `triggers.crons` (`0 * * * *`, כל שעה עגולה) וקורא ל-
`POST /api/v1/digest/run`. ה-API מחליט למי לשלוח: רק למשפחות שהשעה המקומית אצלן
שווה ל-`DIGEST_HOUR` (ברירת מחדל 7), פעם אחת ביום לכל אדם, ורק אם יש מה לספר.

```bash
# בצד ה-Worker (apps/web): אותו סוד שאיתו ה-API מזהה את התזמון
npx wrangler secret put DIGEST_SECRET

# בצד ה-Render: Environment → DIGEST_SECRET, עם אותו ערך
```

`DIGEST_SECRET` אופציונלי. בלעדיו הנתיב פתוח, וזה עדיין בטוח יחסית — ריצה
מוגבלת לשעת הסיכום ולפעם אחת ביום — אבל עדיף שיהיה, כדי שאיש לא יבחר את הרגע.

בדיקה ידנית:

```bash
curl -s -X POST https://<api>/api/v1/digest/run -H "x-digest-secret: <secret>"
# {"sent":0,"failed":0,"skipped":{"outsideHour":2,"disabled":0,"alreadySent":0,"nothingToday":0},"hour":7,...}
```

`outsideHour` גדול מאפס הוא התשובה הנכונה מחוץ לשבע בבוקר. תצוגה מקדימה של
ההודעה עצמה, בלי לשלוח: `GET /api/v1/digest/preview` עם קוקי התחברות.

### התחברות עם Google (אופציונלי)

ההתחברות עם סיסמה עובדת בלי זה. כדי להציג גם "המשך עם Google":

1. ב-[Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   **Create Credentials → OAuth client ID → Web application**. הוסיפו את כתובת
   האתר תחת **Authorized JavaScript origins** (`https://<worker>.workers.dev`
   וגם `http://localhost:5173` לפיתוח). אין צורך ב-redirect URI או ב-client secret.
2. ב-**Audience** לחצו **Publish app**; במצב Testing רק משתמשי בדיקה מתחברים.
3. בצד ה-API הגדירו `GOOGLE_CLIENT_ID`. בלעדיו הכפתור מוסתר והנתיב
   `POST /api/v1/auth/google` מחזיר `503`.
4. בצד הווב הגדירו `VITE_GOOGLE_CLIENT_ID` (אותו ערך; הוא פומבי) בקובץ
   `apps/web/.env.production` או כמשתנה ריפו ב-GitHub (`vars.VITE_GOOGLE_CLIENT_ID`)
   ובנו מחדש את הווב.

### סנכרון יומן Google (אופציונלי)

אותו OAuth client של "התחברות עם Google" משמש גם לסנכרון יומן דו-כיווני. רק
בעל/ת המשפחה מחבר/ת את היומן ממסך היומן, וכל המשפחה רואה את האירועים שנמשכו.

1. ב-[Google Cloud Console](https://console.cloud.google.com/) הפעילו את
   **Google Calendar API** בפרויקט.
2. ב-OAuth client (Web application) הוסיפו תחת **Authorized redirect URIs**:
   - `https://<api>/api/v1/calendar/google/callback`
   - `http://localhost:3001/api/v1/calendar/google/callback` (לפיתוח)
3. בצד ה-API (Render) הגדירו:
   - `GOOGLE_CLIENT_ID` — אותו client ID של התחברות Google.
   - `GOOGLE_CLIENT_SECRET` — ה-client secret של אותו OAuth client. הוא גם
     מפתח ההצפנה של הטוקנים השמורים; שינוי שלו מחייב חיבור מחדש.
   - `GOOGLE_CALENDAR_REDIRECT_URI` (אופציונלי) — ברירת המחדל היא
     `<API_URL>/api/v1/calendar/google/callback`.
4. בלעדי `GOOGLE_CLIENT_ID` ו-`GOOGLE_CLIENT_SECRET` הכרטיס ביומן מציג שהחיבור
   אינו מוגדר, והנתיבים `GET /api/v1/calendar/google/connect` ו-
   `POST /api/v1/calendar/google/sync` מחזירים `503`.

בדיקה: `GET /api/v1/calendar/google/status` עם קוקי התחברות, ולאחר החיבור
`POST /api/v1/calendar/google/sync` מחזיר את מספר האירועים שנשלחו, נמשכו, עודכנו
ונמחקו ואת מועד הסנכרון האחרון.

## שלב 5 (חלופה): Docker Compose

```bash
docker-compose -f docker-compose.prod.yml up -d --build
docker-compose -f docker-compose.prod.yml ps
docker-compose -f docker-compose.prod.yml logs -f
```

הקובץ מרים PostgreSQL בקונטיינר כברירת מחדל, אבל אפשר להצביע על Supabase דרך
`DATABASE_URL` ולמחוק את שירות ה-`postgres` מהקובץ.

### עמודים ציבוריים ו-SEO

הבנייה של הווב מריצה, אחרי Vite, את `apps/web/scripts/prerender.mjs`. הסקריפט כותב עותק של ה-HTML לכל עמוד ציבורי (`/terms`, `/privacy`, `/accessibility`) עם כותרת, תיאור, canonical ונתוני schema משלו, כך שגם בוט שאינו מריץ JavaScript מקבל את העמוד הנכון ולא את דף הבית. ה-nginx שבתוך הקונטיינר כבר מגיש את הקבצים האלה דרך `try_files $uri $uri/ /index.html`, ולכן אין צורך בשינוי נוסף. אם פרוקסי חיצוני מגיש את הקבצים בעצמו, ודאו שהנתיבים האלה מגיעים מהתיקיות ולא כ-fallback ל-`index.html`.

תמונת השיתוף `apps/web/public/og.png` (1200x630) נכללת בבנייה. אם משנים דומיין, עדכנו את `apps/web/src/seo/content.json`, ואת `apps/web/public/robots.txt` ו-`apps/web/public/sitemap.xml`.

## שלב 6: פרוקסי הפוך (Nginx)

רלוונטי לפריסה עצמית ללא Cloudflare. ב-Render וב-Cloudflare ה-TLS והפרוקסי
מסופקים על ידי הספק.

```nginx
server {
    listen 443 ssl;
    server_name app.shlanu.app api.shlanu.app;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    # Proxy ל-Frontend
    location / {
        proxy_pass http://web:80;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Proxy ל-API
    # ה-API סומך על צעד פרוקסי אחד בלבד — זה שאתה רואה כאן. בלעדי הכותרות
    # האלה כל הבקשות ייראו כביאות מאותה כתובת, ומגביל הקצב יחסום את כולם יחד.
    location /api/ {
        proxy_pass http://api:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket
    location /socket.io/ {
        proxy_pass http://api:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## שלב 7: גיבוי מסד נתונים

בתוכנית החינמית של Supabase אין גיבויים אוטומטיים, ולכן יש גיבוי יומי מוצפן
ב-GitHub Actions (workflow בשם Database backup): `pg_dump` לילה-לילה, הצפנת
age למפתח ציבורי, ושמירת הקובץ המוצפן כ-artifact ל-30 יום. המפתח הפרטי לא
נמצא ב-GitHub. הגדרה חד-פעמית, שחזור ובדיקת שחזור: ראו `docs/BACKUPS.md`.

בתוכנית בתשלום אפשר בנוסף להסתמך על הגיבויים היומיים של Supabase
(Project Settings → Database → Backups). בכל מקרה, גיבוי שלא נבדק אינו
גיבוי: שחזרו פעם אחת לסביבה נפרדת וודאו שהנתונים שלמים.

## שלב 8: ניטור והתראות

ה-API חושף `GET /health`, שמחזיר את מצב החיבור למסד הנתונים. חברו אליו שירות
ניטור חיצוני (UptimeRobot, Better Stack, בדיקת uptime של ספק הענן) בבדיקה כל דקה,
והגדירו התראה כשהבדיקה נכשלת פעמיים ברצף. שימו לב שבדיקות תכופות גם מונעות
השהיה של פרויקט Supabase ושל שירות Render בתוכניות החינמיות.

אין עדיין אינטגרציית דיווח שגיאות בתוך האפליקציה. עד שתתווסף, שגיאות נרשמות
ללוג של השירות (`docker-compose -f docker-compose.prod.yml logs -f api` או
לוגים בדשבורד Render), ורמת הפירוט נקבעת ב-`LOG_LEVEL`.

בפרודקשן הלוג נכתב כ-JSON — שורה אחת לכל אירוע (`LOG_FORMAT=json`), כך שכל
כלי איסוף לוגים יכול לאנדקס אותו בלי מפענח ייעודי. כל תשובה כוללת כותרת
`X-Request-Id`, ואותו מזהה מופיע בכל שורת לוג של הבקשה; כשמשתמש מדווח על תקלה,
המזהה מהדפדפן מוביל ישירות לשורות הרלוונטיות.

## בדיקת בריאות מערכת

```bash
curl https://api.shlanu.app/health

# תגובה מצופה:
# {"status":"healthy","timestamp":"...","uptimeSeconds":123,"services":{"database":"connected"}}
```

## בדיקת התראות דחיפה

1. היכנסו לאתר מ**טלפון** (ב-iPhone: שתפו ← "הוספה למסך הבית", ופתחו משם — אחרת
   אין התראות עד iOS 16.4 ומעלה).
2. הגדרות ← "התראות במכשיר" ← הפעלת התראות במכשיר הזה, ואשרו את בקשת הדפדפן.
3. לחצו "התראת בדיקה". ההתראה אמורה להופיע במסך הנעילה גם כשהאפליקציה סגורה.
4. אם לא מופיעה: ודאו ש-`VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` מוגדרים ב-Render,
   ובדקו בלוג `Push delivery failed`.

`GET /api/v1/push/config` מחזיר `{"enabled":true,"publicKey":"..."}` כשיש זוג
מפתחות, ו-`{"enabled":false,"publicKey":null}` כשאין — במקרה השני המתג מוסתר
בהגדרות, וזה המצב הרצוי ולא תקלה.

## בעיות נפוצות

| בעיה | פתרון |
|------|--------|
| שגיאת חיבור למסד נתונים | בדוק `DATABASE_URL` (Session pooler, פורט 5432) ואת הסיסמה המקודדת ב-URL |
| `P1001` — לא ניתן להגיע למסד | הפרויקט ב-Supabase מושהה, או שהכתובת שגויה. הפעילו אותו בדשבורד |
| `P3005` בעלייה | הטבלאות קיימות בלי היסטוריית מיגרציות (מישהו הריץ `db push`). הריצו `prisma migrate resolve --applied` |
| המיגרציה נתקעת על `prepared statement` | ה-`DATABASE_URL` מצביע על transaction pooler (6543). עברו ל-session pooler (5432) |
| `429` לכל המשתמשים בבת אחת | ודא שה-Proxy מעביר `X-Forwarded-For` ושהמכונה מריצה גרסה אחרונה של ה-API |
| שגיאת CORS | עדכן `FRONTEND_URL` |
| `403` עם `CSRF_ORIGIN_MISMATCH` | `FRONTEND_URL` ו-`API_URL` חייבים להיות בדיוק הכתובות שהדפדפן שולח |
| הקישור בהזמנה מצביע על localhost | `API_URL` (או `FRONTEND_URL` לקישור האיפוס) לא עודכן בסביבת הפרודקשן |
| בקשת איפוס סיסמה לא מגיעה | ודא ש-Resend (או SMTP) מוגדר; בלעדיו השרת רושם שגיאה ולא שולח דואר |
| משתמש מדווח על תקלה | בקש ממנו את `X-Request-Id` מתגובת השרת (מופיע בכל תשובה), וחפש אותו בלוג |

## תמיכה

לשאלות ועזרה בפריסה, צור קשר עם צוות הפיתוח.
