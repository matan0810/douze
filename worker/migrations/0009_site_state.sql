-- What the site's admin says to everyone right now (issue #10): a message, the song on stage,
-- and what is paused. One row each, gone once `until` has passed. Append-only: a change is a
-- new file.
CREATE TABLE site_state (
  key TEXT PRIMARY KEY CHECK (key IN ('message', 'song', 'pause.groups', 'pause.signIn')),
  -- As JSON, checked by shared/site.ts when written and when read.
  body TEXT NOT NULL,
  -- NULL for what stays until the admin changes it.
  until INTEGER
);

-- The server's own failures, for the admin: where and what kind, never who or with what.
CREATE TABLE server_errors (
  path TEXT NOT NULL,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (path, kind)
);
