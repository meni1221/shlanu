import { errorMessage } from '../../lib/errorMessage';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import {
  useResetBudgetCycle,
  useUndoBudgetCycleReset,
  useUpdateBudgetCycle,
} from '../../hooks/useBudgetCycle';
import type { BudgetSummary } from '../../lib/types';
import { BUDGET_PAGE_TEXT } from './constants';

/** The cycle controls on the budget screen: start day, reset and undo. */
export const useBudgetCycleActions = (summary: BudgetSummary | undefined) => {
  const toast = useToast();
  const confirm = useConfirm();
  const updateCycle = useUpdateBudgetCycle();
  const resetCycle = useResetBudgetCycle();
  const undoReset = useUndoBudgetCycleReset();

  const changeStartDay = (day: number) => {
    if (day === summary?.cycle.startDay) return;

    updateCycle.mutate(day, {
      onSuccess: () => toast.success(BUDGET_PAGE_TEXT.startDayUpdated),
      onError: (error) =>
        toast.error(BUDGET_PAGE_TEXT.startDayUpdateFailed, errorMessage(error)),
    });
  };

  const resetCurrentCycle = async () => {
    const ok = await confirm({
      title: BUDGET_PAGE_TEXT.resetTitle,
      description: BUDGET_PAGE_TEXT.resetDescription,
      confirmLabel: BUDGET_PAGE_TEXT.resetLabel,
    });
    if (!ok) return;

    resetCycle.mutate(undefined, {
      onSuccess: () => toast.success(BUDGET_PAGE_TEXT.resetDone),
      onError: (error) => toast.error(BUDGET_PAGE_TEXT.resetFailed, errorMessage(error)),
    });
  };

  const undoCurrentReset = () => {
    undoReset.mutate(undefined, {
      onSuccess: () => toast.success(BUDGET_PAGE_TEXT.undoResetDone),
      onError: (error) => toast.error(BUDGET_PAGE_TEXT.undoResetFailed, errorMessage(error)),
    });
  };

  return {
    updateCycle,
    resetCycle,
    undoReset,
    changeStartDay,
    resetCurrentCycle,
    undoCurrentReset,
  };
};
