import { randomUUID } from "node:crypto";
import createHttpError from "http-errors";
import { z } from "zod";
import type {
  CalculationOmission,
  DateChangeProposal,
  FollowUpResult,
  NoteConflict,
  SearchRecordsResult,
  TargetProgressResult,
} from "./agent.types.ts";
import type { PlaybookSection, SalesRecord } from "../sales-data/index.ts";

const assessmentReferenceDate = "2026-12-11";
const decemberStartDate = "2026-12-01";
const targetMonth = "2026-12";
const openStages = new Set([
  "New",
  "Contacted",
  "Qualified",
  "Proposal Sent",
  "Negotiation",
]);

function isOpenOpportunity(record: SalesRecord): boolean {
  return openStages.has(record.deal_stage);
}

function cloneRecord(record: SalesRecord): SalesRecord {
  return { ...record };
}

function findNoteConflicts(records: SalesRecord[]): NoteConflict[] {
  const conflicts: NoteConflict[] = [];

  for (const record of records) {
    if (record.notes === null) {
      continue;
    }

    const note = record.notes.toLowerCase();
    const reasons: string[] = [];
    const notesSayApproved = /\bapproved\b/.test(note);
    const notesSayPending = /\bpending\b/.test(note);
    const notesSayWon =
      /\b(order confirmed|deal won|closed won|purchase confirmed)\b/.test(note);
    const notesSayNotWon =
      /\b(order not confirmed|not confirmed|approval is still pending|chose another supplier|deal lost|order cancelled)\b/.test(
        note,
      );

    if (notesSayApproved && notesSayPending) {
      reasons.push("Notes contain both approved and pending statements.");
    }

    if (!["Won", "Lost"].includes(record.deal_stage) && notesSayWon) {
      reasons.push("Notes suggest a win while the deal stage is open.");
    }

    if (record.deal_stage === "Won" && notesSayNotWon) {
      reasons.push(
        "Notes suggest the deal is not won while the deal stage is Won.",
      );
    }

    if (record.deal_stage === "Lost" && notesSayWon) {
      reasons.push("Notes suggest a win while the deal stage is Lost.");
    }

    for (const reason of reasons) {
      conflicts.push({
        recordId: record.record_id,
        dealStage: record.deal_stage,
        note: record.notes,
        reason: `${reason} The deal stage remains authoritative.`,
      });
    }
  }

  return conflicts;
}

export class AgentRepository {
  private readonly records: SalesRecord[];
  private readonly playbookSections: PlaybookSection[];
  private readonly dateChangeProposals = new Map<string, DateChangeProposal>();

  constructor(records: SalesRecord[], playbookSections: PlaybookSection[]) {
    this.records = records;
    this.playbookSections = playbookSections;
  }

  getAllRecords(): SalesRecord[] {
    return [...this.records];
  }

  get_overdue_followups(
    referenceDate = assessmentReferenceDate,
  ): FollowUpResult {
    const date = this.parseReferenceDate(referenceDate);
    const openRecords = this.records.filter(isOpenOpportunity);
    const overdueFollowUps = openRecords
      .filter(
        ({ next_follow_up_date }) =>
          next_follow_up_date !== null && next_follow_up_date < date,
      )
      .map(cloneRecord);
    const unknownFollowUps = openRecords
      .filter(({ next_follow_up_date }) => next_follow_up_date === null)
      .map((record) => ({
        record: cloneRecord(record),
        reason: "Follow-up date is blank; its overdue status is unknown.",
      }));

    return {
      referenceDate: date,
      overdueFollowUps,
      unknownFollowUps,
      noteConflicts: findNoteConflicts(openRecords),
    };
  }

  get_target_progress(
    referenceDate = assessmentReferenceDate,
  ): TargetProgressResult {
    const date = this.parseReferenceDate(referenceDate);
    const omissions: CalculationOmission[] = [];
    const owners = new Map<
      string,
      { ownerId: string; ownerName: string; team: string }
    >();
    const winsByOwner = new Map<string, number>();
    const unattributed = this.records
      .filter(({ owner_id }) => owner_id === null)
      .map((record) => ({
        record: cloneRecord(record),
        reason:
          "Opportunity is unassigned and cannot be attributed to an owner.",
      }));

    for (const record of this.records) {
      if (record.owner_id === null) {
        continue;
      }

      if (record.owner_name === null || record.team === null) {
        omissions.push({
          recordId: record.record_id,
          ownerId: record.owner_id,
          field: "owner_name/team",
          reason: "Assigned opportunity is missing owner details.",
        });
        continue;
      }

      if (!owners.has(record.owner_id)) {
        owners.set(record.owner_id, {
          ownerId: record.owner_id,
          ownerName: record.owner_name,
          team: record.team,
        });
      }
    }

    for (const record of this.records) {
      if (record.deal_stage !== "Won") {
        continue;
      }

      if (record.last_interaction_date === null) {
        if (date >= decemberStartDate) {
          omissions.push({
            recordId: record.record_id,
            ownerId: record.owner_id,
            field: "last_interaction_date",
            reason:
              "Last interaction date is missing; December eligibility cannot be determined.",
          });
        }
        continue;
      }

      if (
        record.last_interaction_date < decemberStartDate ||
        record.last_interaction_date > date
      ) {
        continue;
      }

      if (record.owner_id === null) {
        omissions.push({
          recordId: record.record_id,
          ownerId: null,
          field: "owner_id",
          reason:
            "Opportunity is unassigned and cannot be attributed to an owner.",
        });
      }

      if (record.deal_value_inr === null) {
        omissions.push({
          recordId: record.record_id,
          ownerId: record.owner_id,
          field: "deal_value_inr",
          reason:
            "Deal value is missing and cannot be included in target progress.",
        });
      }

      if (record.owner_id === null || record.deal_value_inr === null) {
        continue;
      }

      winsByOwner.set(
        record.owner_id,
        (winsByOwner.get(record.owner_id) ?? 0) + record.deal_value_inr,
      );
    }

    const assignedOwners: TargetProgressResult["assignedOwners"] = [];

    for (const owner of owners.values()) {
      const ownerRecords = this.records.filter(
        ({ owner_id }) => owner_id === owner.ownerId,
      );
      const targetRecords = ownerRecords.filter(
        ({ target_month }) => target_month === targetMonth,
      );
      const missingTargetMonthRecords = ownerRecords.filter(
        ({ target_month }) => target_month === null,
      );

      for (const record of missingTargetMonthRecords) {
        omissions.push({
          recordId: record.record_id,
          ownerId: owner.ownerId,
          field: "target_month",
          reason:
            "Target month is missing; the target period cannot be determined.",
        });
      }

      for (const record of targetRecords.filter(
        ({ monthly_target_inr }) => monthly_target_inr === null,
      )) {
        omissions.push({
          recordId: record.record_id,
          ownerId: owner.ownerId,
          field: "monthly_target_inr",
          reason: "Monthly target is missing for 2026-12.",
        });
      }

      if (targetRecords.length === 0) {
        omissions.push({
          recordId: null,
          ownerId: owner.ownerId,
          field: "target_month",
          reason: "No target record is available for 2026-12.",
        });
        continue;
      }

      const uniqueTargets = [
        ...new Set(
          targetRecords
            .map(({ monthly_target_inr }) => monthly_target_inr)
            .filter((value): value is number => value !== null),
        ),
      ];

      if (uniqueTargets.length === 0) {
        continue;
      }

      if (uniqueTargets.length > 1) {
        omissions.push({
          recordId: null,
          ownerId: owner.ownerId,
          field: "monthly_target_inr",
          reason:
            "Conflicting monthly target values exist for this owner in 2026-12.",
        });
        continue;
      }

      const monthlyTargetInr = uniqueTargets[0];

      if (monthlyTargetInr === undefined || monthlyTargetInr <= 0) {
        omissions.push({
          recordId: null,
          ownerId: owner.ownerId,
          field: "monthly_target_inr",
          reason:
            "Monthly target must be greater than zero to calculate progress.",
        });
        continue;
      }

      const wonAmountInr = winsByOwner.get(owner.ownerId) ?? 0;
      assignedOwners.push({
        ...owner,
        monthlyTargetInr,
        wonAmountInr,
        progressPercent: (wonAmountInr / monthlyTargetInr) * 100,
      });
    }

    assignedOwners.sort((left, right) =>
      left.ownerId.localeCompare(right.ownerId),
    );

    return {
      referenceDate: date,
      targetMonth,
      assignedOwners,
      unattributed,
      omissions,
      noteConflicts: findNoteConflicts(this.records),
    };
  }

  get_records(query: string): SearchRecordsResult {
    const normalizedQuery = z.string().trim().min(1).safeParse(query);

    if (!normalizedQuery.success) {
      throw createHttpError(400, "Search query must not be blank.");
    }

    const needle = normalizedQuery.data.toLowerCase();
    const records = this.records.filter((record) =>
      [
        record.record_id,
        record.customer_id,
        record.customer_name,
        record.owner_name,
        record.deal_stage,
      ].some((value) => value?.toLowerCase().includes(needle)),
    );

    return {
      records: records.map(cloneRecord),
      noteConflicts: findNoteConflicts(records),
    };
  }

  get_playbook_guidance(sections?: readonly string[]): PlaybookSection[] {
    const requestedSections =
      sections ?? this.playbookSections.map(({ number }) => number);
    const invalidSections = requestedSections.filter(
      (section) =>
        !this.playbookSections.some(({ number }) => number === section),
    );

    if (invalidSections.length > 0) {
      throw createHttpError(
        400,
        `Unknown playbook section(s): ${invalidSections.join(", ")}.`,
      );
    }

    const requested = new Set(requestedSections);
    return this.playbookSections
      .filter(({ number }) => requested.has(number))
      .map((section) => ({ ...section }));
  }

  propose_date_change(recordId: string, newDate: string): DateChangeProposal {
    const parsedRecordId = z.string().trim().min(1).safeParse(recordId);
    if (!parsedRecordId.success) {
      throw createHttpError(400, "recordId must not be blank.");
    }

    const record = this.records.find(
      ({ record_id }) => record_id === parsedRecordId.data,
    );
    if (!record) {
      throw createHttpError(
        404,
        `Opportunity "${parsedRecordId.data}" was not found.`,
      );
    }

    const parsedDate = z.iso.date().safeParse(newDate);
    if (!parsedDate.success) {
      throw createHttpError(400, "newDate must be a valid YYYY-MM-DD date.");
    }

    const proposal: DateChangeProposal = {
      proposalId: randomUUID(),
      recordId: record.record_id,
      oldDate: record.next_follow_up_date,
      newDate: parsedDate.data,
      status: "pending",
    };

    this.dateChangeProposals.set(proposal.proposalId, proposal);
    return { ...proposal };
  }

  approve_date_change(proposalId: string): DateChangeProposal {
    const proposal = this.dateChangeProposals.get(proposalId);

    if (!proposal) {
      throw createHttpError(
        404,
        `Date-change proposal "${proposalId}" was not found.`,
      );
    }

    if (proposal.status !== "pending") {
      throw createHttpError(409, "Date-change proposal is no longer pending.");
    }

    const record = this.records.find(
      ({ record_id }) => record_id === proposal.recordId,
    );

    if (!record) {
      throw createHttpError(
        404,
        `Opportunity "${proposal.recordId}" was not found.`,
      );
    }

    if (record.next_follow_up_date !== proposal.oldDate) {
      throw createHttpError(
        409,
        "The follow-up date changed after this proposal was created; create a new proposal.",
      );
    }

    record.next_follow_up_date = proposal.newDate;
    proposal.status = "approved";
    return { ...proposal };
  }

  update_follow_up_date(recordId: string, newDate: string): DateChangeProposal {
    const parsedRecordId = z.string().trim().min(1).safeParse(recordId);
    if (!parsedRecordId.success) {
      throw createHttpError(400, "recordId must not be blank.");
    }

    const normalizedId = parsedRecordId.data.toUpperCase();
    const record = this.records.find(
      ({ record_id }) => record_id.toUpperCase() === normalizedId,
    );
    if (!record) {
      throw createHttpError(
        404,
        `Opportunity "${parsedRecordId.data}" was not found.`,
      );
    }

    const parsedDate = z.iso.date().safeParse(newDate);
    if (!parsedDate.success) {
      throw createHttpError(400, "newDate must be a valid YYYY-MM-DD date.");
    }

    const oldDate = record.next_follow_up_date;
    record.next_follow_up_date = parsedDate.data;

    return {
      proposalId: randomUUID(),
      recordId: record.record_id,
      oldDate,
      newDate: record.next_follow_up_date,
      status: "approved",
    };
  }

  private parseReferenceDate(referenceDate: string): string {
    const result = z.iso.date().safeParse(referenceDate);

    if (!result.success) {
      throw createHttpError(
        400,
        "referenceDate must be a valid YYYY-MM-DD date.",
      );
    }

    return result.data;
  }
}
