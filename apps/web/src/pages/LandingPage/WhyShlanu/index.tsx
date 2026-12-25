import Reveal from '../../../components/ui/Reveal';
import { ADVANTAGES } from '../content';
import SectionHeading from '../SectionHeading';
import { t } from '../../../lib/i18n';

/** Why Shlanu over separate or translated apps, one card per advantage. */
const WhyShlanu = () => {
  return (
    <section id="why-shlanu" className="py-16 md:py-24">
      <div className="mx-auto max-w-content px-4">
        <Reveal>
          <SectionHeading
            eyebrow={t('למה שלנו')}
            title={t('היתרון שלנו על פני השאר')}
            subtitle={t('לא עוד אפליקציה מתורגמת, ולא עוד חמש אפליקציות נפרדות')}
          />
        </Reveal>

        <Reveal className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" stagger={0.06}>
          {ADVANTAGES.map((advantage) => (
            <div
              key={advantage.title}
              data-reveal-item
              className="card transition-transform duration-200 ease-out hover:-translate-y-1"
            >
              <div className="mb-4 inline-flex rounded-4 bg-sage-light p-3">
                <advantage.icon className="h-5 w-5 text-forest-text" aria-hidden="true" />
              </div>
              <h3 className="mb-2 text-base font-semibold text-ink">{advantage.title}</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{advantage.description}</p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
};

export default WhyShlanu;
