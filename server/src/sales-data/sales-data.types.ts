import type { z } from 'zod';
import type { dealStages, salesRecordSchema } from './sales-data.schema.ts';

export type DealStage = (typeof dealStages)[number];
export type SalesRecord = z.output<typeof salesRecordSchema>;

export interface PlaybookSection {
  number: string;
  title: string;
  text: string;
}

export interface StartupSalesData {
  records: SalesRecord[];
  playbookSections: PlaybookSection[];
}
