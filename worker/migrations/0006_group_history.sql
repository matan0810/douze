-- What the site's viewing screens need from a group to stand on it alone (DESIGN.md, section
-- 4, "One world"): each member's colour and English name, and each year's own details.
-- Append-only: a change is a new file.

ALTER TABLE members ADD COLUMN name_en TEXT;
-- A game piece's colour, one of shared/pieces.ts; NULL for members from before colours were kept.
ALTER TABLE members ADD COLUMN piece TEXT;

CREATE TABLE years (
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  -- A catalogue id, and the date of the final (YYYY-MM-DD); NULL when not known.
  host_country TEXT,
  final_date TEXT,
  -- Whether the semis and the final add up to a season table.
  season INTEGER NOT NULL CHECK (season IN (0, 1)),
  -- The order the final's songs are performed in, a JSON list of catalogue ids.
  running_order TEXT NOT NULL,
  PRIMARY KEY (group_id, year)
);

-- What was seeded once and is never put back: someone who deletes their account stays deleted.
CREATE TABLE seeded (
  name TEXT PRIMARY KEY,
  at INTEGER NOT NULL
);
