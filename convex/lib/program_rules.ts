import { ConvexError } from "convex/values";

// Programs longer than this are rejected; it also bounds how far back the
// admin list scans to find shows that are still airing.
export const MAX_PROGRAM_MS = 24 * 60 * 60 * 1000;

const MAX_TITLE = 120;
const MAX_DESCRIPTION = 1000;
const MAX_GENRE = 40;

export type ProgramFields = {
  title: string;
  description: string;
  genre: string;
  startTime: string;
  endTime: string;
};

function badRequest(message: string): never {
  throw new ConvexError({ message, code: "BAD_REQUEST" });
}

function toUtcIso(value: string, label: string): string {
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) badRequest(`${label} is not a valid date`);
  return new Date(ms).toISOString();
}

/** Trims, validates, and normalizes program input. Throws BAD_REQUEST on invalid data. */
export function normalizeProgramFields(input: ProgramFields): ProgramFields {
  const title = input.title.trim();
  const description = input.description.trim();
  const genre = input.genre.trim();

  if (!title) badRequest("Title is required");
  if (title.length > MAX_TITLE) badRequest(`Title must be ${MAX_TITLE} characters or fewer`);
  if (description.length > MAX_DESCRIPTION) {
    badRequest(`Description must be ${MAX_DESCRIPTION} characters or fewer`);
  }
  if (!genre) badRequest("Genre is required");
  if (genre.length > MAX_GENRE) badRequest(`Genre must be ${MAX_GENRE} characters or fewer`);

  const startTime = toUtcIso(input.startTime, "Start time");
  const endTime = toUtcIso(input.endTime, "End time");
  const duration = Date.parse(endTime) - Date.parse(startTime);
  if (duration <= 0) badRequest("End time must be after start time");
  if (duration > MAX_PROGRAM_MS) badRequest("A program cannot be longer than 24 hours");

  return { title, description, genre, startTime, endTime };
}
