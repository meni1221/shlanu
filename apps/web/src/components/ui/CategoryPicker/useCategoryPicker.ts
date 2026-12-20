import { useState } from 'react';
import {
  CATEGORY_PRESETS,
  matchCategory,
  mergeCategories,
  normalizeCategoryName,
} from '../../../lib/categories';
import { errorMessage } from '../../../lib/errorMessage';
import type { CategoryKind } from '../../../lib/types';
import { useAddCategory, useFamilyCategories } from '../../../hooks/useFamily';
import { CATEGORY_PICKER_TEXT } from './constants';

interface UseCategoryPickerOptions {
  kind: CategoryKind;
  value: string;
  onChange: (value: string) => void;
}

/**
 * The picker's state: the merged option list (presets plus the family's own
 * categories) and the inline "add" flow for anything missing.
 */
export const useCategoryPicker = ({ kind, value, onChange }: UseCategoryPickerOptions) => {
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

  const closeAdd = () => {
    setIsAdding(false);
    setDraft('');
    setAddError('');
  };

  const openAdd = () => {
    setAddError('');
    setIsAdding(true);
  };

  const submitAdd = async () => {
    const name = normalizeCategoryName(draft);
    if (!name) {
      setAddError(CATEGORY_PICKER_TEXT.nameRequired);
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
      setAddError(errorMessage(err, CATEGORY_PICKER_TEXT.addFailed));
    }
  };

  return {
    options,
    selected,
    isAdding,
    draft,
    setDraft,
    addError,
    isAddPending: addCategory.isPending,
    openAdd,
    closeAdd,
    submitAdd,
  };
};
