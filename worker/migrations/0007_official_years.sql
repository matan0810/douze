-- The official year (issue #10): its date, host, countries, closing times and results are
-- entered once, by the site's admin, and every group reads them from here. A group keeps only
-- its own choices and its members' predictions. Append-only: a change is a new file.

CREATE TABLE official_years (
  year INTEGER PRIMARY KEY,
  -- A catalogue id, and the date of the final (YYYY-MM-DD); NULL when not known.
  host_country TEXT,
  final_date TEXT,
  -- The order the final's songs are performed in, a JSON list of catalogue ids.
  running_order TEXT NOT NULL,
  published_at INTEGER NOT NULL
);

CREATE TABLE official_stages (
  year INTEGER NOT NULL REFERENCES official_years (year) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('final', 'semi-1', 'semi-2')),
  -- A JSON list of catalogue ids, checked by shared/years.ts before it is written.
  countries TEXT NOT NULL,
  lock_at INTEGER NOT NULL,
  -- As JSON, once the stage has closed; NULL until then.
  result TEXT,
  PRIMARY KEY (year, stage)
);

-- What the admin has saved and not published yet: no group sees it.
CREATE TABLE official_drafts (
  year INTEGER PRIMARY KEY,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE official_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  action TEXT NOT NULL,
  subject TEXT
);

-- A group's own choices for a year; without a row, the defaults.
CREATE TABLE group_years (
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  joker INTEGER NOT NULL CHECK (joker IN (0, 1)),
  season INTEGER NOT NULL CHECK (season IN (0, 1)),
  PRIMARY KEY (group_id, year)
);

CREATE TABLE predictions (
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('final', 'semi-1', 'semi-2')),
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  -- The prediction as JSON, checked against the stage by shared/years.ts.
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (group_id, year, stage, member_id)
);
CREATE INDEX predictions_member ON predictions (member_id);

-- What the groups already have is linked, not touched: each year becomes official as the
-- oldest group that plays it has it, and every prediction is copied as it is. The old tables
-- (stages, years, entries) stay, unread, until a later migration drops them.
INSERT INTO official_years (year, host_country, final_date, running_order, published_at)
SELECT p.year, y.host_country, y.final_date, COALESCE(y.running_order, '[]'), 0
FROM (
  SELECT DISTINCT s.year AS year,
    (SELECT g.id FROM stages x JOIN groups g ON g.id = x.group_id
     WHERE x.year = s.year ORDER BY g.created_at, g.id LIMIT 1) AS group_id
  FROM stages s
) p LEFT JOIN years y ON y.year = p.year AND y.group_id = p.group_id;

INSERT INTO official_stages (year, stage, countries, lock_at, result)
SELECT s.year, s.stage, s.countries, s.lock_at, s.result
FROM stages s
WHERE s.group_id = (
  SELECT g.id FROM stages x JOIN groups g ON g.id = x.group_id
  WHERE x.year = s.year ORDER BY g.created_at, g.id LIMIT 1
);

INSERT INTO group_years (group_id, year, joker, season)
SELECT s.group_id, s.year, MAX(s.joker), COALESCE(MAX(y.season), 1)
FROM stages s LEFT JOIN years y ON y.group_id = s.group_id AND y.year = s.year
GROUP BY s.group_id, s.year;

INSERT INTO predictions (group_id, year, stage, member_id, body, updated_at)
SELECT group_id, year, stage, member_id, body, updated_at FROM entries;
