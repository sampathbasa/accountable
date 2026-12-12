// Reply shapes, matching plan 2.3.4. Money is in cents.
import type { Stage } from '../lib/stages';

export type ContactStatus = 'lead' | 'qualified' | 'customer';
export type ActivityType = 'note' | 'call' | 'email';

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface OrganizationRow extends Organization {
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface ContactRow extends Contact {
  organization_name: string | null;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  main_contact_id: number | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

export interface DealRow extends Deal {
  organization_name: string;
  main_contact_name: string | null;
  expected_cents: number;
  late: boolean;
}

export interface DealSaved extends DealRow {
  offer_customer: Contact | null;
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_name: string | null;
  deal_name: string | null;
  overdue: boolean;
  created_by: string | null;
  updated_by: string | null;
}

export interface StageChange {
  id: number;
  deal_id: number;
  deal_name: string;
  from_stage: Stage | null;
  to_stage: Stage;
  changed_at: string;
}

export type TimelineItem =
  | { kind: 'activity'; activity: Activity; at: string }
  | { kind: 'stage_change'; stage_change: StageChange; at: string };

export interface Blocking {
  deal_id: number;
  deal_name: string;
  deal_organization_name: string;
  contact_id: number;
  contact_name: string;
}

export type DeleteCheck =
  | {
      blocked: false;
      deletes: { contacts: number; deals: number; activities: number; stage_changes: number };
      keeps: { activities: number };
    }
  | { blocked: true; message: string; blocking: Blocking[] };

export interface OrganizationDetail extends Organization {
  contacts: ContactRow[];
  deals: DealRow[];
}

export interface ContactDetail extends ContactRow {
  deals: DealRow[];
  timeline: TimelineItem[];
}

export interface DealDetail extends DealRow {
  timeline: TimelineItem[];
}

export interface PipelineColumn {
  stage: Stage;
  count: number;
  value_cents: number;
  expected_cents: number;
  cards: DealRow[];
  hidden_count: number;
}

export interface Pipeline {
  open_value_cents: number;
  open_expected_cents: number;
  open_count: number;
  columns: PipelineColumn[];
}

export interface Dashboard {
  today: string;
  open: { value_cents: number; expected_cents: number; count: number };
  won_month: { value_cents: number; count: number };
  follow_ups_due: { overdue: number; upcoming: number };
  ribbon: { stage: Stage; value_cents: number; count: number; expected_cents: number }[];
  months: { month: string; won_value_cents: number; won_count: number; lost_count: number }[];
  funnel: { stage: Stage; value_cents: number; count: number; carried_pct: number | null }[];
  follow_ups: Activity[];
  recent: TimelineItem[];
}
