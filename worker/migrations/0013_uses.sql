-- How many devices used the site on a day, for the admin: a sum for each day and thing counted
-- (shared/usage.ts), and nothing of which device or whose. Append-only: a change is a new file.
CREATE TABLE uses (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  devices INTEGER NOT NULL,
  PRIMARY KEY (day, event)
);
