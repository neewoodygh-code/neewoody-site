-- Projects tab (2026-12-24, owner: "go ahead and build the Projects tab"; plan in docs/projects-and-business-plan.md).
-- ADDITIVE ONLY: one new table. A project IS the job folder My files already has (client_id + job name in member_files
-- and file_places); a row here only adds the stage, site address, dates and notes. A job folder without a row still
-- shows as a project, and the tools' own data (quotes, invoices, cut sheets, cut lists) is never written.
CREATE TABLE projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_phone TEXT NOT NULL REFERENCES members(phone),
  client_id INTEGER,                         -- clients.id (soft), NULL = no client
  name TEXT NOT NULL,                        -- = the job folder's name, unique per client (checked by the Worker)
  stage TEXT NOT NULL DEFAULT 'enquiry',     -- enquiry | quoted | approved | workshop | installed | paid | lost
  address TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',       -- YYYY-MM-DD or ''
  due_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_projects_member ON projects(member_phone, updated_at DESC);
