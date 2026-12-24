-- Every country that takes part in a year, as the admin lists them once: the semis and the final
-- are chosen from it. A JSON list of catalogue ids; empty for a year entered before this, which
-- is known by the countries of its stages. Append-only: a change is a new file.

ALTER TABLE official_years ADD COLUMN countries TEXT NOT NULL DEFAULT '[]';
