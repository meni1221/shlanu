import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type FamilyDocument = Family & Document;

@Schema({ timestamps: true, collection: 'families' })
export class Family {
  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, default: 'he' })
  defaultLocale: string;

  @Prop({ type: String, default: 'ILS' })
  defaultCurrency: string;

  @Prop({ type: String, default: 'Asia/Jerusalem' })
  timezone: string;

  /**
   * The day of the month the budget cycle starts on, 1–28.
   *
   * Capped at 28 so the day exists in every month: a cycle that starts on the
   * 31st would silently skip February. Changing it starts the next cycle on
   * the new day rather than re-cutting the month already in progress.
   */
  @Prop({ type: Number, default: 1, min: 1, max: 28 })
  budgetStartDay: number;

  /**
   * A manual reset of the running cycle. Kept as a timestamp rather than by
   * deleting expenses: the page starts counting from here again, while the
   * history stays where it was.
   */
  @Prop({ type: Date, default: null })
  budgetCycleResetAt: Date | null;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;

  @Prop({ type: Date, default: Date.now })
  updatedAt: Date;
}

export const FamilySchema = SchemaFactory.createForClass(Family);
