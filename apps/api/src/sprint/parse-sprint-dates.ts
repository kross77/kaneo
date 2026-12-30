import { HTTPException } from "hono/http-exception";
import {
  validateAndParseDate,
  validateDateRange,
} from "../utils/validate-dates";

export function parseSprintDates(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
) {
  const parsedStart =
    startDate === undefined
      ? undefined
      : startDate === null
        ? null
        : validateAndParseDate(startDate, "startDate");
  const parsedEnd =
    endDate === undefined
      ? undefined
      : endDate === null
        ? null
        : validateAndParseDate(endDate, "endDate");

  if (parsedStart !== undefined || parsedEnd !== undefined) {
    validateDateRange(
      parsedStart === undefined ? undefined : parsedStart,
      parsedEnd === undefined ? undefined : parsedEnd,
    );
  }

  return { startDate: parsedStart, endDate: parsedEnd };
}

export function normalizeSprintName(name: string) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new HTTPException(400, { message: "Name cannot be empty" });
  }
  return trimmed;
}
