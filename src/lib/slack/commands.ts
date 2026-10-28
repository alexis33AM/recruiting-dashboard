import { isSlackUserId } from "@/lib/slack/mentions";
import { isRealIsoDate } from "@/lib/slack/reporting-date";

export type SlackCommand =
  | { kind: "confirm_recruiter"; slackUserId: string }
  | { kind: "confirm_driver"; rawName: string }
  | { kind: "confirm_date"; date: string }
  | { kind: "ignore" }
  | { kind: "correct_recruiter"; slackUserId: string }
  | { kind: "correct_driver"; rawName: string };

export function parseSlackCommand(text: string): SlackCommand | null {
  const trimmed = text.trim();
  const recruiter = /^confirm recruiter\s+<@([UW][A-Z0-9]+)(?:\|[^>]+)?>\s*$/i.exec(trimmed);
  if (recruiter?.[1] && isSlackUserId(recruiter[1])) {
    return { kind: "confirm_recruiter", slackUserId: recruiter[1] };
  }
  const driver = /^confirm driver\s+(.+)$/i.exec(trimmed);
  if (driver?.[1]) return { kind: "confirm_driver", rawName: driver[1].trim() };
  const date = /^confirm date\s+(\d{4}-\d{2}-\d{2})\s*$/i.exec(trimmed);
  if (date?.[1] && isRealIsoDate(date[1])) return { kind: "confirm_date", date: date[1] };
  if (/^ignore\s*$/i.test(trimmed)) return { kind: "ignore" };
  const correctRecruiter = /^correct recruiter\s+<@([UW][A-Z0-9]+)(?:\|[^>]+)?>\s*$/i.exec(trimmed);
  if (correctRecruiter?.[1] && isSlackUserId(correctRecruiter[1])) {
    return { kind: "correct_recruiter", slackUserId: correctRecruiter[1] };
  }
  const correctDriver = /^correct driver\s+(.+)$/i.exec(trimmed);
  if (correctDriver?.[1]) return { kind: "correct_driver", rawName: correctDriver[1].trim() };
  return null;
}
