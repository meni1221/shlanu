import { z } from 'zod';
import type { Currency } from '../../lib/types';
import { t } from '../../lib/i18n';

/** Currencies the budget screens offer, in the order they are listed. */
export const CURRENCIES: Currency[] = ['ILS', 'USD', 'EUR', 'GBP'];

export const budgetSchema = z.object({
  name: z.string().min(1, t('נדרש שם לתקציב')),
  amount: z.coerce.number().min(0, t('הסכום לא יכול להיות שלילי')),
  currency: z.enum(['ILS', 'USD', 'EUR', 'GBP']),
  period: z.enum(['MONTHLY', 'YEARLY']),
  memberUserId: z.string().optional(),
});

export type BudgetFormData = z.infer<typeof budgetSchema>;

export const expenseSchema = z.object({
  category: z.string().min(1, t('נדרשת קטגוריה')),
  amount: z.coerce.number().gt(0, t('הסכום חייב להיות גדול מאפס')),
  currency: z.enum(['ILS', 'USD', 'EUR', 'GBP']),
  description: z.string().optional(),
  occurredAt: z.string().min(1, t('נדרש תאריך')),
  spentByUserId: z.string().nullable().optional(),
});

export type ExpenseFormData = z.infer<typeof expenseSchema>;
