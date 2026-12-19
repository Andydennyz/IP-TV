import { format } from "date-fns";

/** Formats an ISO instant for a `datetime-local` input in the viewer's timezone. */
export function toLocalInput(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}
