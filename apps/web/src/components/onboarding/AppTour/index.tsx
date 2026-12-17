import { useEffect, useState } from 'react';
import {
  IconBabyBottle,
  IconCalendar,
  IconChecklist,
  IconLayoutDashboard,
  IconSparkles,
  IconWallet,
} from '@tabler/icons-react';
import Modal from '../../ui/Modal';
import { onTourStart, rememberTour } from '../../../lib/tour';

const STEPS: Array<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}> = [
  {
    icon: IconSparkles,
    title: 'ברוכים הבאים לשלנו',
    body: 'סרטון קצר מציג איך הכול עובד — ואם רוצים, אפשר להמשיך לסיור המהיר שלבי אחר שלב.',
  },
  {
    icon: IconLayoutDashboard,
    title: 'סקירה כללית',
    body: 'המסך הראשון עונה על השאלה "מה קורה היום": מה דחוף, מה באיחור, מה קורה בתינוק, ואיך נראה התקציב.',
  },
  {
    icon: IconChecklist,
    title: 'משימות',
    body: 'מוסיפים משימה, מקצים אותה למי שצריך וקובעים תאריך. מי שקיבל משימה מקבל התראה — ולא צריך לזכור לספר לו.',
  },
  {
    icon: IconCalendar,
    title: 'יומן משפחתי',
    body: 'כל האירועים של כל בני המשפחה על ציר זמן אחד, עם תזכורת לפני שזה מתחיל.',
  },
  {
    icon: IconBabyBottle,
    title: 'שגרת התינוק',
    body: 'האכלות, שינה וחיתולים בלחיצה אחת. המסך תמיד מראה מתי היה הדבר האחרון — גם בשלוש לפנות בוקר.',
  },
  {
    icon: IconWallet,
    title: 'תקציב, התראות והגדרות',
    body: 'הוצאות לפי קטגוריות וסיכום חודשי, והתראות שמגיעות ישר לטלפון — כולל סיכום יומי בבוקר. בהגדרות אפשר להפעיל נעילת מסך.',
  },
];

/**
 * The first-run introduction: the tutorial video, then a short walkthrough of
 * each screen.
 *
 * It reads as a story about the family's day rather than a feature list, and it
 * is a modal on purpose: a tour that points at elements breaks whenever a card
 * moves, and this one has to keep working for years.
 */
const AppTour = () => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => onTourStart(() => {
    setStep(0);
    setOpen(true);
  }), []);

  const finish = () => {
    rememberTour();
    setOpen(false);
  };

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <Modal
      open={open}
      title={current.title}
      onClose={finish}
      className={step === 0 ? 'sm:max-w-2xl' : ''}
      footer={
        <>
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => (isLast ? finish() : setStep(step + 1))}
          >
            {isLast ? 'מתחילים' : 'הבא'}
          </button>
          {step > 0 && (
            <button type="button" className="btn-ghost btn-sm" onClick={() => setStep(step - 1)}>
              חזרה
            </button>
          )}
          {!isLast && (
            <button type="button" className="btn-ghost btn-sm" onClick={finish}>
              דילוג על הסיור
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {step === 0 && (
          <div className="overflow-hidden rounded-12 border border-border bg-ink">
            <video
              className="aspect-video w-full"
              controls
              playsInline
              preload="metadata"
              poster="/videos/tutorial-poster.jpg"
            >
              <source src="/videos/shlanu-tutorial-90s.mp4" type="video/mp4" />
              הדפדפן הזה לא תומך בניגון וידאו.
            </video>
          </div>
        )}

        {step > 0 && (
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sage-light text-forest">
            <current.icon className="h-6 w-6" />
          </span>
        )}

        <p className="text-sm leading-relaxed text-ink">{current.body}</p>

        <div className="flex items-center gap-2" aria-label={`שלב ${step + 1} מתוך ${STEPS.length}`}>
          {STEPS.map((item, index) => (
            <span
              key={item.title}
              className={`h-2 rounded-full transition-all ${
                index === step ? 'w-6 bg-forest' : 'w-2 bg-border'
              }`}
            />
          ))}
          <span className="ms-auto text-xs text-ink-secondary">
            {step + 1} מתוך {STEPS.length}
          </span>
        </div>
      </div>
    </Modal>
  );
};

export default AppTour;
