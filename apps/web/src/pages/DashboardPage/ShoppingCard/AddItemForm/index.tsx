import { useState, type FormEvent } from 'react';
import { IconPlus } from '@tabler/icons-react';
import { t } from '../../../../lib/i18n';

interface AddItemFormProps {
  /** True while the add request is in flight. */
  isAdding: boolean;
  onAdd: (name: string) => void;
}

/** One field and a button: adding to the list should take two seconds. */
const AddItemForm = ({ isAdding, onAdd }: AddItemFormProps) => {
  const [name, setName] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setName('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <label htmlFor="shopping-add" className="sr-only">
        {t('הוספת פריט לרשימת הקניות')}
      </label>
      <input
        id="shopping-add"
        className="input"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={t('מה צריך לקנות?')}
        maxLength={120}
        autoComplete="off"
      />
      <button
        type="submit"
        className="btn-primary btn-sm shrink-0"
        disabled={isAdding || !name.trim()}
        aria-label={t('הוספה לרשימת הקניות')}
      >
        <IconPlus className="h-4 w-4" />
        {t('הוספה')}
      </button>
    </form>
  );
};

export default AddItemForm;
