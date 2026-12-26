-- Handing a group over is two steps (SERVER.md in the template, "Roles"): the member its owner
-- offered it to, until they accept or either of them calls it off.
ALTER TABLE groups ADD COLUMN offered_to TEXT REFERENCES members (id) ON DELETE SET NULL;
