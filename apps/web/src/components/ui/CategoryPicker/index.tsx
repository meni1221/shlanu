import { IconPlus } from '@tabler/icons-react';
import type { CategoryKind } from '../../../lib/types';
import AddCategoryForm from './AddCategoryForm';
import CategoryChip from './CategoryChip';
import { CATEGORY_PICKER_TEXT } from './constants';
import { useCategoryPicker } from './useCategoryPicker';
import './style.scss';

interface CategoryPickerProps {
  /** Kept on the group so tests and labels can point at it (`task-category`…). */
  id: string;
  kind: CategoryKind;
  value?: string;
  onChange: (value: string) => void;
  error?: string;
}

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
  const picker = useCategoryPicker({ kind, value, onChange });
  const labelId = `${id}-label`;

  return (
    <div>
      <span id={labelId} className="label">
        {CATEGORY_PICKER_TEXT.label}
      </span>
      <div id={id} role="group" aria-labelledby={labelId} className="category-picker__options">
        {picker.options.map((option) => {
          const isSelected = option === picker.selected;
          return (
            <CategoryChip
              key={option}
              label={option}
              isSelected={isSelected}
              onToggle={() => onChange(isSelected ? '' : option)}
            />
          );
        })}

        {!picker.isAdding && (
          <button type="button" onClick={picker.openAdd} className="category-picker__new-button">
            <IconPlus className="category-picker__new-icon" aria-hidden="true" />
            {CATEGORY_PICKER_TEXT.newCategory}
          </button>
        )}
      </div>

      {picker.isAdding && (
        <AddCategoryForm
          inputId={`${id}-new`}
          draft={picker.draft}
          onDraftChange={picker.setDraft}
          error={picker.addError}
          isPending={picker.isAddPending}
          onSubmit={() => void picker.submitAdd()}
          onCancel={picker.closeAdd}
        />
      )}

      {error && <p className="category-picker__error">{error}</p>}
    </div>
  );
};

export default CategoryPicker;
