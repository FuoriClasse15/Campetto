ALTER TABLE players ADD COLUMN IF NOT EXISTS pin_hash text;
ALTER TABLE players ADD COLUMN IF NOT EXISTS pin_fails integer NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;
ALTER TABLE players ALTER COLUMN skill SET DEFAULT 6;

-- toglie la rosa iniziale: ognuno si registra da sé
CREATE TEMP TABLE rosa_iniziale AS SELECT id FROM players WHERE pin_hash IS NULL AND name IN ('Davide','Gianluca','Alessandro','Daniele','Andrea','Nichol','GPP','Paolino','Samuele','Brinz','Antony','Seby','Magazzù','Vincenzo','Davide Agostino','Francesco');
DELETE FROM attendance WHERE player_id IN (SELECT id FROM rosa_iniziale);
DELETE FROM lineup WHERE player_id IN (SELECT id FROM rosa_iniziale);
DELETE FROM picks WHERE player_id IN (SELECT id FROM rosa_iniziale) OR owner_id IN (SELECT id FROM rosa_iniziale);
DELETE FROM ratings WHERE player_id IN (SELECT id FROM rosa_iniziale);
UPDATE push_subs SET player_id = NULL WHERE player_id IN (SELECT id FROM rosa_iniziale);
DELETE FROM players WHERE id IN (SELECT id FROM rosa_iniziale);
DROP TABLE rosa_iniziale;
