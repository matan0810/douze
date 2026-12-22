-- The method for every site (SERVER.md in the template, "Sign-in"): an account is a keyed hash
-- of Google's id and nothing else, so the email and the name are dropped; PKCE's verifier is
-- kept for the ten minutes of a sign-in; the greeting name and the way back wait in the
-- one-time code for two minutes; and an account records when it was last used, so one left
-- idle can be deleted. Append-only.

-- Accounts made before this held Google's id in clear: nobody used them (sign-in was not
-- released), so they go, and their sessions and codes with them.
DELETE FROM accounts;

ALTER TABLE accounts DROP COLUMN email;
ALTER TABLE accounts DROP COLUMN name;
ALTER TABLE accounts ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0;

ALTER TABLE sign_ins ADD COLUMN verifier TEXT NOT NULL DEFAULT '';
-- Where to go after sign-in: a path of the site's hash addresses, checked when stored.
ALTER TABLE sign_ins ADD COLUMN back TEXT NOT NULL DEFAULT '/';
ALTER TABLE sign_ins DROP COLUMN return_to;

ALTER TABLE login_codes ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE login_codes ADD COLUMN back TEXT NOT NULL DEFAULT '/';

-- Every time-based deletion reads by these.
CREATE INDEX accounts_last_seen ON accounts (last_seen_at);
CREATE INDEX sessions_expires ON sessions (expires_at);
CREATE INDEX sign_ins_expires ON sign_ins (expires_at);
CREATE INDEX login_codes_expires ON login_codes (expires_at);
CREATE INDEX counters_until ON counters (until);
