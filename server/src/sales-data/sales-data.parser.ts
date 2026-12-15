import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { salesRecordSchema } from "./sales-data.schema.ts";
import type {
  PlaybookSection,
  SalesRecord,
  StartupSalesData,
} from "./sales-data.types.ts";

export function parseSalesRecords(csv: string): SalesRecord[] {
  let rows: Record<string, string>[];

  try {
    rows = parse<Record<string, string>>(csv, {
      columns: true,
      bom: true,
      skip_empty_lines: true,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not parse sales_records.csv: ${detail}`, {
      cause: error,
    });
  }

  if (rows.length === 0) {
    throw new Error("sales_records.csv contains no opportunity records.");
  }

  const recordIds = new Set<string>();

  return rows.map((row, index) => {
    const rowNumber = index + 2;
    const result = salesRecordSchema.safeParse(row);

    if (!result.success) {
      const issues = result.error.issues
        .map(({ path, message }) => `${path.join(".") || "row"}: ${message}`)
        .join("; ");
      throw new Error(`Invalid sales_records.csv row ${rowNumber}: ${issues}`);
    }

    if (recordIds.has(result.data.record_id)) {
      throw new Error(
        `Duplicate record_id "${result.data.record_id}" in sales_records.csv row ${rowNumber}.`,
      );
    }

    recordIds.add(result.data.record_id);
    return result.data;
  });
}

export function parsePlaybookSections(playbook: string): PlaybookSection[] {
  const headings = [...playbook.matchAll(/^(\d{2})\. ([^\r\n]+)$/gm)];
  const expectedNumbers = Array.from({ length: 8 }, (_, index) =>
    String(index + 1).padStart(2, "0"),
  );

  if (
    headings.length !== expectedNumbers.length ||
    headings.some(([_, number], index) => number !== expectedNumbers[index])
  ) {
    throw new Error(
      "sales_playbook.txt must contain sections 01 through 08 in order.",
    );
  }

  return headings.map((heading, index) => {
    const start = heading.index;
    const end = headings[index + 1]?.index ?? playbook.length;
    const number = heading[1];
    const title = heading[2];

    if (start === undefined || number === undefined || title === undefined) {
      throw new Error("Could not parse a sales playbook section heading.");
    }

    return {
      number,
      title,
      text: playbook.slice(start, end).trimEnd(),
    };
  });
}

export async function loadStartupSalesData(): Promise<StartupSalesData> {
  const [csv, playbook] = await Promise.all([
    readFile(new URL("./sales_records.csv", import.meta.url), "utf8"),
    readFile(new URL("./sales_playbook.txt", import.meta.url), "utf8"),
  ]);

  return {
    records: parseSalesRecords(csv),
    playbookSections: parsePlaybookSections(playbook),
  };
}
