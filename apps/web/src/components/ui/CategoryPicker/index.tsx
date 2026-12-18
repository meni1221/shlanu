import { useState } from 'react';
import { IconCheck, IconPlus } from '@tabler/icons-react';
import {
  CATEGORY_MAX_LENGTH,
  CATEGORY_PRESETS,
  matchCategory,
  mergeCategories,
  normalizeCategoryName,
} from '../../../lib/categories';
import { errorMessage } from '../../../lib/errorMessage';
import type { CategoryKind } from '../../../lib/types';
import { useAddCategory, useFamilyCategories } from '../../../hooks/useFamily';
import { t } from '../../../lib/i18n';

interface CategoryPickerProps {
  /** Kept on the group so tests and labels can point at it (`task-category`…). */
  id: string;
  kind: CategoryKind;
  value?: string;
  onChange: (value: string) => void;
  error?: string;
}

const chipClass = (selected: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
    selected
      ? 'border-forest bg-sage-light font-medium text-forest'
      : 'border-border bg-surface text-ink hover:bg-cream'
  }`;

/**
 * The category field: a closed list of presets plus the family's own
 * categories, with an inline "add" flow for anything missing.
 *
 * Buttons are toggle chips rather than a select because the whole list stays
 * visible at a glance and works with a thumb on a phone. Clicking the selected
 * chip clears it — the field is optional on tasks and events and required on
 * expenses, where an empty value is caught by form validation.
 */
const CategoryPicker = ({ id, kind, value = '', onChange, error }: CategoryPickerProps) => {
  const { data: custom } = useFamilyCategories();
  const addCategory = useAddCategory();
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [addError, setAddError] = useState('');

  const options = mergeCategories(CATEGORY_PRESETS[kind], [
    ...(custom?.[kind] ?? []),
    ...(value ? [value] : []),
  ]);
  const selected = matchCategory(options, value);
  const labelId = `${id}-label`;

  const closeAdd = () => {
    setIsAdding(false);
    setDraft('');
    setAddError('');
  };

  const submitAdd = async () => {
    const name = normalizeCategoryName(draft);
    if (!name) {
      setAddError(t('נדרש שם לקטגוריה'));
      return;
    }

    const existing = matchCategory(options, name);
    if (existing) {
      onChange(existing);
      closeAdd();
      return;
    }

    try {
      const response = await addCategory.mutateAsync({ kind, name });
      const added = matchCategory(response.data?.[kind] ?? [], name) ?? name;
      onChange(added);
      closeAdd();
    } catch (err) {
      setAddError(errorMessage(err, t('הוספת הקטגוריה נכשלה')));
    }
  };

  return (
    <div>
      <span id={labelId} className="label">
        {t('קטגוריה')}
      </span>
      <div id={id} role="group" aria-labelledby={labelId} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = option === selected;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onChange(isSelected ? '' : option)}
              className={chipClass(isSelected)}
            >
              {isSelected && <IconCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              {option}
            </button>
          );
        })}

        {!isAdding && (
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setIsAdding(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:bg-cream hover:text-ink"
          >
            <IconPlus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('קטגוריה חדשה')}
          </button>
        )}
      </div>

      {isAdding && (
        <div className="mt-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id={`${id}-new`}
              className="input h-9 min-w-0 flex-1"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void submitAdd();
                } else if (event.key === 'Escape') {
                  event.stopPropagation();
                  closeAdd();
                }
              }}
              maxLength={CATEGORY_MAX_LENGTH}
              placeholder={t('שם הקטגוריה')}
              aria-label={t('שם הקטגוריה החדשה')}
              autoFocus
            />
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => void submitAdd()}
              disabled={addCategory.isPending}
            >
              {addCategory.isPending ? t('מוסיף…') : t('הוספה')}
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={closeAdd}>
              {t('ביטול')}
            </button>
          </div>
          {addError && (
            <p className="mt-1 text-xs text-error" role="alert">
              {addError}
            </p>
          )}
        </div>
      )}

      {error && <p className="mt-1 text-xs text-error">{error}</p>}
    </div>
  );
};

export default CategoryPicker;
