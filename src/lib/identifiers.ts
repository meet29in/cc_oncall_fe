import type { Schedule } from "./types";

/**
 * The identifier that a name or some loose typing stands for: "SNP Gateways" becomes
 * snp_gateways. It is empty if there is nothing in the text to make one of.
 */
export const toIdentifier = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // an accent, now apart from its letter
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_/, "")
    .slice(0, 64)
    .replace(/_$/, "");

/** The schedule that an identifier points to. Capitals make no difference. */
export function resolveIdentifier(schedules: Iterable<Schedule>, identifier: string): Schedule | undefined {
  const wanted = identifier.toLowerCase();
  return [...schedules].find((schedule) => schedule.identifier === wanted || schedule.aliases.includes(wanted));
}
