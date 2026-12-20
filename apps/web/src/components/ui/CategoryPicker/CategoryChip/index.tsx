import { IconCheck } from '@tabler/icons-react';
import './style.scss';

interface CategoryChipProps {
  label: string;
  isSelected: boolean;
  onToggle: () => void;
}

/** One toggle chip in the category list; clicking the selected chip clears it. */
const CategoryChip = ({ label, isSelected, onToggle }: CategoryChipProps) => (
  <button
    type="button"
    aria-pressed={isSelected}
    onClick={onToggle}
    className={`category-chip${isSelected ? ' category-chip--selected' : ''}`}
  >
    {isSelected && <IconCheck className="category-chip__icon" aria-hidden="true" />}
    {label}
  </button>
);

export default CategoryChip;
