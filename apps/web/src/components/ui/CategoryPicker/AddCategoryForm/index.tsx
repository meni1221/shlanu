import { CATEGORY_MAX_LENGTH } from '../../../../lib/categories';
import { ADD_CATEGORY_FORM_TEXT } from './constants';
import './style.scss';

interface AddCategoryFormProps {
  /** Kept on the input so tests and labels can point at it (`task-category-new`…). */
  inputId: string;
  draft: string;
  onDraftChange: (value: string) => void;
  error: string;
  isPending: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}

/** The inline "new category" row: a name, an add button and a way back. */
const AddCategoryForm = ({
  inputId,
  draft,
  onDraftChange,
  error,
  isPending,
  onSubmit,
  onCancel,
}: AddCategoryFormProps) => (
  <div className="add-category-form">
    <div className="add-category-form__row">
      <input
        id={inputId}
        className="input add-category-form__input"
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            onSubmit();
          } else if (event.key === 'Escape') {
            event.stopPropagation();
            onCancel();
          }
        }}
        maxLength={CATEGORY_MAX_LENGTH}
        placeholder={ADD_CATEGORY_FORM_TEXT.namePlaceholder}
        aria-label={ADD_CATEGORY_FORM_TEXT.nameLabel}
        autoFocus
      />
      <button type="button" className="btn-primary btn-sm" onClick={onSubmit} disabled={isPending}>
        {isPending ? ADD_CATEGORY_FORM_TEXT.adding : ADD_CATEGORY_FORM_TEXT.add}
      </button>
      <button type="button" className="btn-ghost btn-sm" onClick={onCancel}>
        {ADD_CATEGORY_FORM_TEXT.cancel}
      </button>
    </div>
    {error && (
      <p className="add-category-form__error" role="alert">
        {error}
      </p>
    )}
  </div>
);

export default AddCategoryForm;
