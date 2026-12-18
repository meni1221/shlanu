import { useSeo } from '../../hooks/useSeo';
import { publicPageSeo } from '../../lib/seo';
import LegalPage from '../../components/layout/LegalPage';
import ContactLink from '../../components/ui/ContactLink';
import { t } from '../../lib/i18n';

const PrivacyPage = () => {
  useSeo({ ...publicPageSeo('/privacy'), path: '/privacy' });

  return (
    <LegalPage>
      <div className="mx-auto max-w-3xl">
        <h1 className="page-title mb-6">{t('מדיניות פרטיות')}</h1>

        <div className="card space-y-6">
          <section>
            <h2 className="section-title mb-2">{t('כללי ומי אנחנו')}</h2>
            <p className="text-body">
              {t(
                'שלנו ("השירות") הוא שירות מקוון לניהול החיים המשפחתיים — משימות, לוח שנה, תקציב, שגרת תינוק ומידע משפחתי נוסף. אנחנו מכבדים את פרטיות המשתמשים ומתחייבים לשמור על המידע האישי הנמסר לנו בהתאם לדין החל במדינת ישראל, ובכלל זה חוק הגנת הפרטיות, התשמ"א-1981, ותיקון 13 לחוק.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('איסוף מידע')}</h2>
            <p className="text-body mb-3">
              {t('בעת השימוש בשירות נאסף מידע אישי הנמסר מרצון על ידי המשתמש, כגון:')}
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>{t('שם מלא')}</li>
              <li>{t('כתובת דואר אלקטרוני')}</li>
              <li>{t('מספר טלפון')}</li>
              <li>
                {t(
                  'התכנים שאתם מזינים לשירות – משימות, אירועים ביומן, רשומות תקציב ורשומות שגרת תינוק',
                )}
              </li>
              <li>{t('פרטים נוספים הנמסרים דרך טפסי יצירת קשר')}</li>
            </ul>
            <p className="text-body mt-3">
              {t(
                'השירות אינו אוסף מידע סטטיסטי ואינו עושה שימוש בכלי מדידה, פרסום או מעקב של צדדים שלישיים.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('חיבור לחשבון Google וליומן Google')}</h2>
            <p className="text-body">
              {t(
                'אפשר להירשם ולהתחבר לשירות גם עם חשבון Google. בהרשמה עם Google נבקש, באותו מסך הסכמה, גם הרשאה לסנכרון יומן Google שלכם (קריאה וכתיבה של אירועים), כדי שהאירועים יופיעו בשירות מההתחלה. ההרשאה ליומן אינה חובה: אפשר לסרב לה ועדיין להירשם, ולחבר את היומן מאוחר יותר ממסך היומן. אם אישרתם, נשמור אסימוני גישה מוצפנים לצורך הסנכרון בלבד, ולא נעשה בהם שימוש אחר. אפשר לנתק את היומן בכל עת ממסך היומן, וכן לבטל את הגישה גם בהגדרות חשבון ה-Google שלכם.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('עוגיות (Cookies)')}</h2>
            <p className="text-body">
              {t(
                'השירות עושה שימוש בעוגיית התחברות חיונית בלבד. העוגייה נשמרת באופן מאובטח ואינה נגישה לקוד שרץ בדפדפן (HttpOnly), ומטרתה היחידה היא לזהות אתכם לאחר הכניסה לחשבון ולשמור על החיבור. שם העוגייה',
              )}
              <span dir="ltr" className="font-medium">
                session
              </span>
              {t(
                ', ותוקפה עד 30 יום או עד ליציאה מהחשבון. ההעדפות שתבחרו – כגון שפה והעדפות נגישות – נשמרות באחסון המקומי של הדפדפן, במכשיר שלכם בלבד. אין בשירות עוגיות פרסום או מעקב.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('שימוש במידע')}</h2>
            <p className="text-body mb-3">{t('המידע שנאסף ישמש אותנו למטרות הבאות:')}</p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>{t('מענה לפניות וליצירת קשר עם המשתמשים.')}</li>
              <li>
                {t(
                  'מתן השירותים – שמירת המידע שהזנתם והצגתו לכם ולבני המשפחה שהצטרפו למשפחה שלכם בשירות.',
                )}
              </li>
              <li>{t('שיפור ושכלול השירותים.')}</li>
              <li>
                {t(
                  'שליחת עדכונים והודעות תפעוליות בנוגע לשירות – בכפוף להסכמת המשתמש ובאפשרות להסיר את ההסכמה (Opt-out) בכל עת.',
                )}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('מסירת מידע לצדדים שלישיים')}</h2>
            <p className="text-body mb-3">
              {t('אנחנו לא נעביר מידע אישי לצדדים שלישיים, למעט באחד מהמקרים הבאים:')}
            </p>
            <ul className="list-disc ps-6 space-y-1 text-body">
              <li>{t('כאשר הדבר נדרש על פי דין, צו שיפוטי או דרישה של רשות מוסמכת.')}</li>
              <li>{t('לצורך הגנה משפטית או שמירה על זכויותינו.')}</li>
              <li>{t('כאשר ניתן לכך אישור מפורש מהמשתמש.')}</li>
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('אבטחת מידע')}</h2>
            <p className="text-body">
              {t(
                'אנחנו נוקטים באמצעי אבטחה סבירים ומקובלים לשם הגנה על המידע האישי הנמסר לנו, מפני גישה בלתי מורשית, שימוש לרעה או חשיפה. הסיסמאות נשמרות באופן מוצפן בלבד ואינן נשמרות כטקסט קריא. עם זאת, אין ביכולתנו להבטיח אבטחה מוחלטת של מידע המועבר באמצעים דיגיטליים.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('זכויות המשתמש')}</h2>
            <p className="text-body">
              {t(
                'בהתאם לדין, כל משתמש רשאי לעיין במידע הנוגע אליו המצוי בידינו, ולבקש את תיקונו או מחיקתו. בקשה כאמור ניתן להפנות אלינו לפי פרטי הקשר שלהלן.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('שינויים במדיניות הפרטיות')}</h2>
            <p className="text-body">
              {t(
                'אנו שומרים לעצמנו את הזכות לעדכן מעת לעת את מדיניות הפרטיות. הנוסח המעודכן יפורסם בעמוד זה ויכנס לתוקף החל ממועד פרסומו.',
              )}
            </p>
          </section>

          <section>
            <h2 className="section-title mb-2">{t('יצירת קשר')}</h2>
            <div className="text-body space-y-1">
              <p>
                {t('טלפון:')} <ContactLink />
              </p>
            </div>
          </section>
        </div>
      </div>
    </LegalPage>
  );
};

export default PrivacyPage;
