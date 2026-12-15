import { z } from 'zod';

export const dealStages = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Won',
  'Lost',
] as const;

const nullableText = z.string().transform((value) => {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
});

const nullableDate = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.union([z.null(), z.iso.date()]));

const nullableInr = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(
    z.union([
      z.null(),
      z
        .string()
        .regex(/^\d+$/, 'Expected a whole, non-negative INR amount')
        .transform(Number)
        .refine(
          Number.isSafeInteger,
          'INR amount exceeds the safe integer range',
        ),
    ]),
  );

const nullableTargetMonth = nullableText.pipe(
  z.union([z.null(), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]),
);

const nullableNotes = z
  .string()
  .transform((value) => (value.trim().length === 0 ? null : value));

export const salesRecordSchema = z
  .object({
    record_id: z.string().trim().min(1),
    customer_id: nullableText,
    customer_name: nullableText,
    city: nullableText,
    owner_id: nullableText,
    owner_name: nullableText,
    team: nullableText,
    deal_stage: z.enum(dealStages),
    deal_value_inr: nullableInr,
    created_date: nullableDate,
    last_interaction_date: nullableDate,
    next_follow_up_date: nullableDate,
    monthly_target_inr: nullableInr,
    target_month: nullableTargetMonth,
    notes: nullableNotes,
  })
  .strict()
  .superRefine((record, context) => {
    const ownerFields = [record.owner_id, record.owner_name, record.team];
    const allOwnerFieldsBlank = ownerFields.every((value) => value === null);
    const allOwnerFieldsPresent = ownerFields.every((value) => value !== null);

    if (!allOwnerFieldsBlank && !allOwnerFieldsPresent) {
      context.addIssue({
        code: 'custom',
        path: ['owner_id'],
        message:
          'owner_id, owner_name, and team must either all be set or all be blank',
      });
    }

    if (record.owner_id === null && record.monthly_target_inr !== null) {
      context.addIssue({
        code: 'custom',
        path: ['monthly_target_inr'],
        message: 'An unassigned opportunity cannot have an owner monthly target',
      });
    }
  });
