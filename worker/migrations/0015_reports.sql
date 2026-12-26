-- What people wrote of something that went wrong: their words, the screen and the version, and
-- nothing that says who. Deleted once handled, or after REPORT_DAYS (`shared/reports.ts`).
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  words TEXT NOT NULL,
  screen TEXT NOT NULL,
  version TEXT NOT NULL,
  at INTEGER NOT NULL
);
