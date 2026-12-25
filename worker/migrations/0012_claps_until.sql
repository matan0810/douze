-- Applause is of the moment, not kept: each total has a time it is gone by (shared/claps.ts).
-- What was counted before this has none, so it goes with the next clean-up.
ALTER TABLE claps ADD COLUMN until INTEGER NOT NULL DEFAULT 0;
CREATE INDEX claps_until ON claps (until);
