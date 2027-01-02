-- Materials list on a project, step 1 (2026-12-31, owner: "tick off what materials have already been bought ... at how
-- much"; plan in docs/projects-and-business-plan.md). ADDITIVE ONLY: one new table. What a project NEEDS is counted on the
-- page from its cut lists and designs; only what a person decides or pays is stored here. Rows sit in a job folder
-- (client_id + job) like member_files and file_places, so renaming or moving a project takes them along.
CREATE TABLE project_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_phone TEXT NOT NULL REFERENCES members(phone),
  client_id INTEGER,                         -- clients.id (soft), NULL = no client
  job TEXT NOT NULL DEFAULT '',              -- the project's name; '' = the project was removed, the row is kept
  kind TEXT NOT NULL,                        -- buy = a purchase | item = typed onto the list | src = how a save is counted
  name TEXT NOT NULL,                        -- the material; for src the save, e.g. cut:l123 or smart:45
  qty REAL NOT NULL DEFAULT 0,
  amount REAL,                               -- buy: paid in total, GHS; NULL = not entered yet, 0 = already had it
  supplier TEXT NOT NULL DEFAULT '',
  bought_on TEXT NOT NULL DEFAULT '',        -- YYYY-MM-DD or ''
  mode TEXT NOT NULL DEFAULT '',             -- src: all | hw (hardware only) | off
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_project_materials_member ON project_materials(member_phone, id);
