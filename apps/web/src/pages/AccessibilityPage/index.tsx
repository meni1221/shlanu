import { useSeo } from '../../hooks/useSeo';
import { publicPageSeo } from '../../lib/seo';
import LegalPage from '../../components/layout/LegalPage';

const AccessibilityPage = () => {
  useSeo({ ...publicPageSeo('/accessibility'), path: '/accessibility' });

  return (
    <LegalPage>
      <div className="mx-auto max-w-3xl">
        <h1 className="page-title mb-6">הצהרת נגישות</h1>

        <div className="card space-y-6">
          <section>
            <h2 className="section-title mb-2">מבוא</h2>
            <p className="text-body">
              אנחנו ב'שלנו' רואים חשיבות רבה בהנגשת האתר והשירותים לכלל הציבור, לרבות אנשים עם מוגבלויות. אנו פועלים בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ"ח-1998, ולתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013, מתוך אמונה כי לכל אדם מגיעה האפשרות ליהנות מהשירות ומהמידע המוצג באתר בנוחות ובשוויון. כחלק מאחריותנו החברתית, אנו משקיעים מאמצים מתמשכים בשיפור הנגישות באתר ובשירות.
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">רמת הנגישות באתר</h2>
            <p className="text-body mb-3">
              אתר זה עומד בדרישות תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013. התאמות הנגישות בוצעו עפ"י המלצות התקן הישראלי (ת"י 5568) לנגישות תכנים באינטרנט ברמה AA, ובהתאם למסמך WCAG2.0 הבינלאומי. בין ההתאמות שבוצעו:
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>מבנה סמנטי המותאם לעבודה עם טכנולוגיות מסייעות, ותמיכה בדפוס השימוש המקובל להפעלה עם מקלדת בעזרת מקשי החיצים, Enter ו-Esc ליציאה מתפריטים וחלונות.</li>
              <li>התאמה לתצוגה בדפדפנים הנפוצים ולשימוש בטלפון הסלולרי.</li>
              <li>תמיכה בתוכנות הקראת מסך – לחוויית גלישה מיטבית מומלץ להשתמש בגרסה העדכנית ביותר של תוכנת NVDA.</li>
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-2">תפריט הנגישות באתר</h2>
            <p className="text-body mb-3">
              תפריט הנגישות הצף זמין בכל עמוד באתר. ההעדפות שתבחרו נשמרות במכשיר שלכם וממשיכות לחול גם בביקורים הבאים, ובכלל זה:
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>קביעת גודל הגופן, בין 70% ל-200%.</li>
              <li>בחירה בין מצבי ניגודיות: רגילה, גבוהה, כהה או מונוכרומטית.</li>
              <li>השבתת אנימציות ומעברים.</li>
              <li>הסתרת תמונות.</li>
              <li>השתקת קול.</li>
              <li>מעבר ישיר להצהרת הנגישות המלאה.</li>
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-2">תכנים באתר</h2>
            <p className="text-body">
              אם נתקלתם בתוכן שאינו נגיש באופן מלא, נשמח אם תפנו אלינו ונדאג להנגיש עבורכם את המידע המבוקש.
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">מידע בפורמט נגיש</h2>
            <p className="text-body">
              אנחנו מעמידים לרשות המשתמשים אפשרות לקבלת מידע בפורמטים נגישים, המותאמים לאנשים עם מוגבלות. לפניות ולמידע נוסף בנושא נגישות נשמח שתפנו אלינו.
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">נתקלתם בבעיית נגישות?</h2>
            <p className="text-body">
              אנו עושים מאמצים רבים על מנת לאפשר לכלל ציבור המשתמשים חוויית גלישה נוחה ונגישה. יחד עם זאת, ייתכן שרכיבים מסוימים באתר טרם הונגשו במלואם. אם נתקלתם בבעיית נגישות כלשהי, או שיש בידכם הצעה לשיפור, מוזמנים לעדכן אותנו ואנו נפעל לפתור את הבעיה בהקדם האפשרי.
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">יצירת קשר בנושא נגישות</h2>
            <p className="text-body mb-3">לפניות, הבהרות ובקשות בנושא נגישות ניתן לפנות אלינו:</p>
            <div className="text-body space-y-1">
              <p>טלפון: 053-3011599</p>
            </div>
          </section>
        </div>
      </div>
    </LegalPage>
  );
};

export default AccessibilityPage;
