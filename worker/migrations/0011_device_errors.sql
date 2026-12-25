-- The site's failures on visitors' devices, for the admin: which version, screen and kind, and
-- where in the site's code. Never who, on what device, or the error's words. Append-only: a
-- change is a new file.
CREATE TABLE device_errors (
  version TEXT NOT NULL,
  screen TEXT NOT NULL,
  kind TEXT NOT NULL,
  -- Line and column in the published script.
  place TEXT NOT NULL,
  count INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (version, screen, kind, place)
);
