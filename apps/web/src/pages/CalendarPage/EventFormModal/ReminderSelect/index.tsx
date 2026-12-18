import { IconBell } from '@tabler/icons-react';

export type ReminderChoice = 'none' | '15' | '60' | '1440';

const OPTIONS: { value: ReminderChoice; label: string }[] = [
  { value: 'none', label: 'בלי תזכורת' },
  { value: '15', label: '15 דקות לפני' },
  { value: '60', label: 'שעה לפני' },
  { value: '1440', label: 'יום לפני' },
];

interface ReminderSelectProps {
  value: ReminderChoice;
  onChange: (value: ReminderChoice) => void;
}

/** How long before the event the family gets a reminder, push included. */
const ReminderSelect = ({ value, onChange }: ReminderSelectProps) => (
  <div>
    <label htmlFor="event-reminder" className="label">
      <span className="inline-flex items-center gap-1.5">
        <IconBell className="h-4 w-4" aria-hidden="true" />
        תזכורת
      </span>
    </label>
    <select
      id="event-reminder"
      className="input"
      value={value}
      onChange={(event) => onChange(event.target.value as ReminderChoice)}
    >
      {OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    <p className="mt-1 text-xs text-ink-secondary">
      כל בני המשפחה יקבלו התראה לפני האירוע
    </p>
  </div>
);

export default ReminderSelect;
