-- The invitation's secret itself, sealed with the Worker's key (`worker/src/seal.ts`), so that
-- every manager can send the link again. NULL for a link made before this, until a device
-- that has it hands it over. `invite_hash` stays what a presented secret is checked against.
ALTER TABLE groups ADD COLUMN invite_sealed TEXT;
