import type { Layer, Source } from "@/engine/types";

/* What the API sends and accepts. Times are ISO strings in UTC. */

export type Role = "admin" | "responder" | "viewer";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  timezone: string;
  phone: string | null;
  slackUserId: string | null;
  color: number;
  active: boolean;
  createdAt: string;
}

export const channels = ["push", "sms", "voice", "email", "slack"] as const;
export type Channel = (typeof channels)[number];

export interface Me {
  user: User;
  teams: Record<string, TeamRole>;
  canSwitchUser: boolean;
  signedInByProxy: boolean;
  mockedChannels: Channel[];
}

export type TeamRole = "manager" | "member";

export interface Team {
  id: string;
  name: string;
  description: string;
  members: { userId: string; role: TeamRole }[];
  createdAt: string;
}

export interface NotificationRule {
  channel: Channel;
  delayMinutes: number;
}

export interface OnCallFilter {
  mine: boolean;
  teamIds: string[];
  status: "" | "on_call_now" | "has_gaps";
  query: string;
}

export interface SavedFilter {
  id: string;
  name: string;
  filter: OnCallFilter;
  isDefault: boolean;
}

export interface TimeOff {
  id: string;
  userId: string;
  kind: "vacation" | "sick" | "other";
  start: string;
  end: string;
  note: string;
}

export interface CalendarFeed {
  id: string;
  scheduleId: string | null;
  url: string;
  createdAt: string;
  lastFetchedAt: string | null;
}

export interface NamedLayer extends Layer {
  name: string;
}

export interface Schedule {
  id: string;
  teamId: string;
  name: string;
  /** Its first identifier, which always belongs to it. */
  identifier: string;
  /** Its other identifiers. Each can be pointed to another schedule. */
  aliases: string[];
  description: string;
  timezone: string;
  version: number;
  /** From the bottom of the stack to the top. */
  layers: NamedLayer[];
  createdAt: string;
  updatedAt: string;
}

export interface Span {
  start: string;
  end: string;
}

export interface Shift extends Span {
  userId: string | null;
  source: Source | null;
}

export type OverrideReason = "vacation" | "sick" | "partial_shift" | "holiday" | "swap" | "other";

export interface ScheduleOverride extends Span {
  id: string;
  scheduleId: string;
  userId: string;
  reason: OverrideReason;
  note: string;
  swapRequestId: string | null;
  createdBy: string;
  createdAt: string;
}

export interface Conflict extends Span {
  scheduleId: string;
  userId: string;
  timeOff: TimeOff;
}

export interface Timeline {
  scheduleId: string;
  from: string;
  to: string;
  /** From the top of the stack to the bottom. */
  layers: { id: string; name: string; priority: number; timezone: string; shifts: Shift[] }[];
  overrides: ScheduleOverride[];
  final: Shift[];
  gaps: Span[];
  conflicts: Conflict[];
}

export interface Duty {
  userId: string;
  /** Null if further off than the API looks. */
  since: string | null;
  until: string | null;
  source: Source;
}

export interface BoardEntry {
  scheduleId: string;
  memberIds: string[];
  current: Duty | null;
  next: Duty | null;
  timeline: Shift[];
  gaps: Span[];
  conflicts: Conflict[];
}

export interface PersonalShift extends Span {
  scheduleId: string;
  source: Source;
}

export interface Swap {
  id: string;
  scheduleId: string;
  requesterId: string;
  teammateId: string;
  give: Span;
  take: Span | null;
  message: string;
  status: "pending" | "approved" | "declined" | "cancelled" | "expired";
  decisionNote: string;
  decidedAt: string | null;
  createdAt: string;
}

export type TargetType = "schedule" | "identifier" | "user" | "team";

export interface Target {
  type: TargetType;
  /** Of an identifier, the identifier itself. It pages whichever schedule that points to at the time. */
  id: string;
}

export interface EscalationStep {
  targets: Target[];
  waitMinutes: number;
}

export interface EscalationPolicy {
  id: string;
  teamId: string;
  name: string;
  description: string;
  steps: EscalationStep[];
  repeatCount: number;
  version: number;
  updatedAt: string;
}

export interface Service {
  id: string;
  teamId: string;
  escalationPolicyId: string;
  name: string;
  description: string;
  /** Left out for people who could not change the service. */
  integrationKey?: string;
  /** False once it has been deleted. It is still listed, because past incidents name it. */
  active: boolean;
  createdAt: string;
}

export type Severity = "critical" | "error" | "warning" | "info";
export type IncidentStatus = "triggered" | "acknowledged" | "resolved";

export interface Incident {
  id: string;
  number: number;
  serviceId: string;
  dedupKey: string;
  title: string;
  severity: Severity;
  source: string;
  status: IncidentStatus;
  alertCount: number;
  triggeredAt: string;
  lastAlertAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  responderIds: string[];
  escalation: { policyId: string; policyName: string; steps: EscalationStep[]; repeatCount: number };
  /** The next step to run, and how many times the chain has repeated. */
  step: number;
  loop: number;
  nextEscalationAt: string | null;
}

export type LogEvent =
  | "triggered"
  | "severity_raised"
  | "escalated"
  | "step_skipped"
  | "escalation_exhausted"
  | "notified"
  | "notification_failed"
  | "acknowledged"
  | "resolved"
  | "note";

export interface LogEntry {
  id: number;
  event: LogEvent;
  actorUserId: string | null;
  message: string;
  createdAt: string;
}

export interface IncidentDetail extends Incident {
  timeline: LogEntry[];
  alerts: { id: number; action: string; summary: string; payload: unknown; receivedAt: string }[];
  notifications: {
    id: string;
    userId: string;
    channel: Channel;
    status: "pending" | "sending" | "sent" | "failed" | "cancelled";
    sendAt: string;
    sentAt: string | null;
    attempts: number;
    provider: string | null;
    lastError: string | null;
  }[];
}

export interface EngineerLoad {
  userId: string;
  totalHours: number;
  businessHours: number;
  /** Weekday nights. */
  offHours: number;
  weekendHours: number;
  shifts: number;
  pages: number;
  nightPages: number;
}

export interface LoadReport {
  engineers: EngineerLoad[];
  scheduledHours: number;
  uncoveredHours: number;
}

/** Times are in seconds, and null when nothing was acknowledged or resolved. */
export interface ResponseStats {
  key: string;
  incidents: number;
  acknowledged: number;
  resolved: number;
  mtta: number | null;
  mttr: number | null;
  medianAcknowledge: number | null;
  medianResolve: number | null;
}

export interface ResponseReport {
  /** When the first incident on record began, or null if there has never been one. */
  since: string | null;
  overall: ResponseStats;
  weekly: ResponseStats[];
  byService: ResponseStats[];
  byUser: ResponseStats[];
}

/** Sent over the live stream when something changes. */
export type LiveEvent =
  | { type: "resync" }
  | { type: "incident" | "schedule"; id: string }
  | { type: "swap" | "page"; id: string; message: string };
