export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  name text NOT NULL,
  phone text,
  phone_verified_at text,
  phone_verify_hash text,
  phone_verify_expires text,
  role text NOT NULL,
  state text,
  status text NOT NULL DEFAULT 'pending',
  organization_id text,
  digest_preference text NOT NULL DEFAULT 'daily',
  sms_opt_in boolean NOT NULL DEFAULT false,
  sms_consent_at text,
  sms_weekly boolean NOT NULL DEFAULT false,
  sms_alerts boolean NOT NULL DEFAULT false,
  sms_stop boolean NOT NULL DEFAULT false,
  unsubscribe_token text NOT NULL UNIQUE,
  onboarding_step integer NOT NULL DEFAULT 1,
  onboarding_json text NOT NULL DEFAULT '{}',
  onboarding_complete boolean NOT NULL DEFAULT false,
  onboarding_skipped boolean NOT NULL DEFAULT false,
  reminder_days text NOT NULL DEFAULT '90,60,30,7,0',
  last_digest_on text,
  last_sms_on text,
  created_at text NOT NULL,
  updated_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY,
  name text NOT NULL,
  owner_user_id text NOT NULL,
  license_types text NOT NULL DEFAULT '',
  checklist_json text NOT NULL DEFAULT '{}',
  plan_id text,
  seats integer NOT NULL DEFAULT 0,
  subscription_status text NOT NULL DEFAULT 'none',
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS memberships (
  id text PRIMARY KEY,
  organization_id text NOT NULL,
  user_id text,
  invited_email text NOT NULL,
  invited_name text,
  status text NOT NULL,
  token text NOT NULL,
  invited_at text NOT NULL,
  consented_at text
);
CREATE TABLE IF NOT EXISTS licenses (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  type text NOT NULL,
  state text NOT NULL,
  license_number text,
  issued_on text,
  expires_on text,
  needs_review boolean NOT NULL DEFAULT false,
  exclusion_flag boolean NOT NULL DEFAULT false,
  exclusion_override text,
  exclusion_source text,
  exclusion_detail text,
  possible_exclusion boolean NOT NULL DEFAULT false,
  last_health text,
  last_alerted_health text,
  last_verified_at text,
  created_at text NOT NULL,
  updated_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
  id text PRIMARY KEY,
  license_id text NOT NULL,
  user_id text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  data_base64 text NOT NULL,
  review_status text NOT NULL DEFAULT 'pending',
  created_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS verification_events (
  id text PRIMARY KEY,
  license_id text NOT NULL,
  actor_id text,
  result text NOT NULL,
  note text,
  source text NOT NULL,
  verified_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS consents (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  kind text NOT NULL,
  granted_at text NOT NULL,
  ip text,
  detail text
);
CREATE TABLE IF NOT EXISTS reminders (
  id text PRIMARY KEY,
  license_id text NOT NULL,
  user_id text NOT NULL,
  kind integer NOT NULL,
  scheduled_for text NOT NULL,
  sent_at text,
  skipped_at text
);
CREATE TABLE IF NOT EXISTS questions (
  id text PRIMARY KEY,
  name text,
  email text,
  body text NOT NULL,
  topic text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  answer text,
  answered_by text,
  created_at text NOT NULL,
  published_at text
);
CREATE TABLE IF NOT EXISTS help_requests (
  id text PRIMARY KEY,
  name text,
  email text,
  phone text,
  message text NOT NULL,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS invoice_requests (
  id text PRIMARY KEY,
  organization_id text NOT NULL,
  user_id text NOT NULL,
  plan_id text NOT NULL,
  seats integer NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'open',
  admin_note text,
  created_at text NOT NULL,
  resolved_at text
);
CREATE TABLE IF NOT EXISTS payments (
  id text PRIMARY KEY,
  stripe_id text NOT NULL UNIQUE,
  kind text NOT NULL,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'usd',
  status text NOT NULL,
  user_id text,
  org_id text,
  plan_id text,
  seats integer,
  created_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS stripe_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  received_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_log (
  id text PRIMARY KEY,
  actor_id text,
  action text NOT NULL,
  entity_type text,
  entity_id text,
  metadata text,
  ip text,
  created_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  reset_at text NOT NULL
);
CREATE TABLE IF NOT EXISTS outbound_messages (
  id text PRIMARY KEY,
  channel text NOT NULL,
  user_id text,
  to_address text NOT NULL,
  subject text,
  body text NOT NULL,
  kind text NOT NULL,
  status text NOT NULL,
  error text,
  created_at text NOT NULL,
  sent_at text
);
CREATE TABLE IF NOT EXISTS verification_links (
  id text PRIMARY KEY,
  license_type text NOT NULL,
  state text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  notes text NOT NULL DEFAULT '',
  method text NOT NULL
);
CREATE TABLE IF NOT EXISTS exclusion_entries (
  id text PRIMARY KEY,
  source text NOT NULL,
  last_name text,
  first_name text,
  state text,
  npi text,
  upin text,
  excl_type text,
  excl_date text
);
CREATE TABLE IF NOT EXISTS exclusion_meta (
  source text PRIMARY KEY,
  fetched_at text,
  row_count integer NOT NULL DEFAULT 0,
  note text
);
CREATE INDEX IF NOT EXISTS licenses_user_idx ON licenses (user_id);
CREATE INDEX IF NOT EXISTS memberships_org_idx ON memberships (organization_id);
CREATE INDEX IF NOT EXISTS questions_status_idx ON questions (status);
CREATE INDEX IF NOT EXISTS outbound_status_idx ON outbound_messages (status);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS cc_reminder_emails boolean NOT NULL DEFAULT true;
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS red_since text;
ALTER TABLE invoice_requests ADD COLUMN IF NOT EXISTS term_years integer NOT NULL DEFAULT 0;
ALTER TABLE invoice_requests ADD COLUMN IF NOT EXISTS discount_percent integer NOT NULL DEFAULT 0;
ALTER TABLE invoice_requests ADD COLUMN IF NOT EXISTS amount_cents integer;
CREATE TABLE IF NOT EXISTS care_cases (
  id text PRIMARY KEY,
  license_id text NOT NULL,
  user_id text NOT NULL,
  kind text NOT NULL,
  assigned_to text,
  notes text NOT NULL DEFAULT '',
  handoff_note text,
  opened_at text NOT NULL,
  red_at text,
  first_contact_at text,
  updated_at text NOT NULL,
  status text NOT NULL DEFAULT 'open'
);
CREATE TABLE IF NOT EXISTS lapse_events (
  id text PRIMARY KEY,
  license_id text NOT NULL,
  user_id text NOT NULL,
  organization_id text,
  from_expires text NOT NULL,
  to_expires text NOT NULL,
  recorded_at text NOT NULL
);
CREATE INDEX IF NOT EXISTS care_open_idx ON care_cases (status, kind);
`;
