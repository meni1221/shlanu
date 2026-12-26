import { useSeo } from '../../hooks/useSeo';
import { publicPageSeo } from '../../lib/seo';
import LegalPage from '../../components/layout/LegalPage';
import ContactLink from '../../components/ui/ContactLink';
import { t } from '../../lib/i18n';

const AccessibilityPage = () => {
  useSeo({ ...publicPageSeo('/accessibility'), path: '/accessibility' });

  return (
    <LegalPage>
      <div className="mx-auto max-w-3xl">
        <h1 className="page-title mb-6">{t('הצהרת נגישות')}</h1>

        <div className="card space-y-6">
          <section>
            <h2 className="section-title mb-2">{t('מבוא')}</h2>
            <p className="text-body">
              {t(
                'אנחנו ב\'שלנו\' רואים חשיבות רבה בהנגשת האתר והשירותים לכלל הציבור, לרבות אנשים עם מוגבלויות. אנו פועלים בהתאם לחוק שוויון זכויות לאנשים עם מוגבלות, התשנ"ח-1998, ולתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013, מתוך אמונה כי לכל אדם מגיעה האפשרות ליהנות מהשירות ומהמידע המוצג באתר בנוחות ובשוויון. כחלק מאחריותנו החברתית, אנו משקיעים מאמצים מתמשכים בשיפור הנגישות באתר ובשירות.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('רמת הנגישות באתר')}</h2>
            <p className="text-body mb-3">
              {t(
                'אתר זה עומד בדרישות תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013. התאמות הנגישות בוצעו עפ"י המלצות התקן הישראלי (ת"י 5568) לנגישות תכנים באינטרנט ברמה AA, ובהתאם למסמך WCAG2.0 הבינלאומי. בין ההתאמות שבוצעו:',
              )}
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>
                {t(
                  'מבנה סמנטי המותאם לעבודה עם טכנולוגיות מסייעות, ותמיכה בדפוס השימוש המקובל להפעלה עם מקלדת בעזרת מקשי החיצים, Enter ו-Esc ליציאה מתפריטים וחלונות.',
                )}
              </li>
              <li>{t('התאמה לתצוגה בדפדפנים הנפוצים ולשימוש בטלפון הסלולרי.')}</li>
              <li>
                {t(
                  'תמיכה בתוכנות הקראת מסך – לחוויית גלישה מיטבית מומלץ להשתמש בגרסה העדכנית ביותר של תוכנת NVDA.',
                )}
              </li>
            </ul>
          </section>

          <section>
            <p className="text-body">
              {t(
                'מומלץ להשתמש בגרסאות עדכניות של Chrome, Safari, Edge או Firefox. תוכן שהוזן על ידי משתמשים ותכנים של צדדים שלישיים עשויים שלא להיות נגישים במלואם; אם נתקלתם בקושי, פנו אלינו ונסייע.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('תפריט הנגישות באתר')}</h2>
            <p className="text-body mb-3">
              {t(
                'תפריט הנגישות הצף זמין בכל עמוד באתר. ההעדפות שתבחרו נשמרות במכשיר שלכם וממשיכות לחול גם בביקורים הבאים, ובכלל זה:',
              )}
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>{t('קביעת גודל הגופן, בין 70% ל-200%.')}</li>
              <li>{t('בחירה בין מצבי ניגודיות: רגילה, גבוהה, כהה או מונוכרומטית.')}</li>
              <li>{t('השבתת אנימציות ומעברים.')}</li>
              <li>{t('הסתרת תמונות.')}</li>
              <li>{t('השתקת קול.')}</li>
              <li>{t('מעבר ישיר להצהרת הנגישות המלאה.')}</li>
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('תכנים באתר')}</h2>
            <p className="text-body">
              {t(
                'אם נתקלתם בתוכן שאינו נגיש באופן מלא, נשמח אם תפנו אלינו ונדאג להנגיש עבורכם את המידע המבוקש.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('מידע בפורמט נגיש')}</h2>
            <p className="text-body">
              {t(
                'אנחנו מעמידים לרשות המשתמשים אפשרות לקבלת מידע בפורמטים נגישים, המותאמים לאנשים עם מוגבלות. לפניות ולמידע נוסף בנושא נגישות נשמח שתפנו אלינו.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('נתקלתם בבעיית נגישות?')}</h2>
            <p className="text-body">
              {t(
                'אנו עושים מאמצים רבים על מנת לאפשר לכלל ציבור המשתמשים חוויית גלישה נוחה ונגישה. יחד עם זאת, ייתכן שרכיבים מסוימים באתר טרם הונגשו במלואם. אם נתקלתם בבעיית נגישות כלשהי, או שיש בידכם הצעה לשיפור, מוזמנים לעדכן אותנו ואנו נפעל לפתור את הבעיה בהקדם האפשרי.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('יצירת קשר בנושא נגישות')}</h2>
            <p className="text-body mb-3">
              {t('לפניות, הבהרות ובקשות בנושא נגישות ניתן לפנות אלינו:')}
            </p>
            <p className="text-body mb-3">
              {t(
                'איש הקשר לנושא נגישות הוא Meni Levi, ואפשר לפנות אליו בדוא״ל support@shlanu.com או בטלפון המופיע למטה. השירות מקוון בלבד ואין קבלת קהל פיזית.',
              )}
            </p>
            <div className="text-body space-y-1">
              <p>
                {t('דוא״ל וטלפון:')} <ContactLink />
              </p>
            </div>
          </section>

          <p className="text-caption">{t('עודכן לאחרונה: 27 בדצמבר 2026')}</p>
        </div>
      </div>
    </LegalPage>
  );
};

export default AccessibilityPage;
