-- v2 : packs (bundles), journal d'activité des commandes abandonnées, onglet Sheets des abandons.
SET search_path TO kbcod;

ALTER TABLE offers DROP CONSTRAINT IF EXISTS offers_type_check;
ALTER TABLE offers ADD CONSTRAINT offers_type_check CHECK (type IN ('quantity','bundle','upsell','downsell','post_purchase'));

ALTER TABLE google_connections ADD COLUMN IF NOT EXISTS columns jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE google_connections ADD COLUMN IF NOT EXISTS insert_at_top boolean NOT NULL DEFAULT false;
ALTER TABLE google_connections ADD COLUMN IF NOT EXISTS abandoned_sheet_title text;

ALTER TABLE abandoned ADD COLUMN IF NOT EXISTS recovery_token text;
ALTER TABLE abandoned ADD COLUMN IF NOT EXISTS utm jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE submissions ADD COLUMN IF NOT EXISTS utm jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS submissions_shop_status_created ON submissions(shop_id, status, created_at DESC);

