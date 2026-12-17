-- Admin "Clear resolved" on the Safety call-outs monitor (2026-12-17, owner request).
-- ADDITIVE ONLY. Call-outs are evidence and are never deleted (CONCIERGE_CONTEXT.md): clearing only stamps
-- cleared_at so the admin monitor hides the row by default; "Show cleared" still lists it.
ALTER TABLE callouts ADD COLUMN cleared_at TEXT;
