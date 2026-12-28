-- The site no longer saves the words people type. Clear any saved earlier.
-- Counts by doctor type and area stay.
UPDATE OR IGNORE events SET q = '' WHERE q <> '';
DELETE FROM events WHERE q <> '';
