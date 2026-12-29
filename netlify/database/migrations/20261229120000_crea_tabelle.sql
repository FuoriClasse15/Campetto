CREATE TABLE IF NOT EXISTS players (id serial PRIMARY KEY, name text NOT NULL, photo text, photo_v bigint NOT NULL DEFAULT 0, skill real NOT NULL DEFAULT 6.5, guest boolean NOT NULL DEFAULT false, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS matches (id text PRIMARY KEY, starts_at timestamptz NOT NULL, location text NOT NULL DEFAULT 'Campo da calcetto', city text NOT NULL DEFAULT 'Saponara', status text NOT NULL DEFAULT 'open', score_a integer, score_b integer, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS attendance (match_id text NOT NULL, player_id integer NOT NULL, status text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (match_id, player_id));
CREATE TABLE IF NOT EXISTS lineup (match_id text NOT NULL, player_id integer NOT NULL, team text NOT NULL, x real NOT NULL, y real NOT NULL, PRIMARY KEY (match_id, player_id));
CREATE TABLE IF NOT EXISTS picks (match_id text NOT NULL, owner_id integer NOT NULL, player_id integer NOT NULL, PRIMARY KEY (match_id, owner_id, player_id));
CREATE TABLE IF NOT EXISTS ratings (match_id text NOT NULL, player_id integer NOT NULL, rating real NOT NULL DEFAULT 6, goals integer NOT NULL DEFAULT 0, mvp boolean NOT NULL DEFAULT false, best_goal boolean NOT NULL DEFAULT false, missed_goal boolean NOT NULL DEFAULT false, missed_penalty boolean NOT NULL DEFAULT false, PRIMARY KEY (match_id, player_id));
CREATE TABLE IF NOT EXISTS push_subs (endpoint text PRIMARY KEY, p256dh text NOT NULL, auth text NOT NULL, player_id integer);
CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value text NOT NULL);

-- rosa iniziale
INSERT INTO players (name, skill)
SELECT * FROM (VALUES ('Davide', 10), ('Gianluca', 9), ('Samuele', 9), ('Magazzù', 8), ('Davide Agostino', 8), ('Alessandro', 7), ('Daniele', 7), ('Andrea', 7), ('Paolino', 7), ('Seby', 7), ('Vincenzo', 7), ('Francesco', 7), ('GPP', 6.5), ('Nichol', 6), ('Antony', 5), ('Brinz', 4)) AS v(name, skill)
WHERE NOT EXISTS (SELECT 1 FROM players);
