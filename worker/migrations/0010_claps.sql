-- Applause at the end of a final's ceremony (issue #1): how much each member of a group got,
-- from everyone in it together. Never who clapped. Append-only: a change is a new file.
CREATE TABLE claps (
  group_id TEXT NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  member_id TEXT NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  n INTEGER NOT NULL,
  PRIMARY KEY (group_id, year, member_id)
);
CREATE INDEX claps_member ON claps (member_id);
