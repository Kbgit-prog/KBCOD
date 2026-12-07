-- v2 : nouveaux pixels (Taboola, Kwai).
SET search_path TO kbcod;

ALTER TABLE pixels DROP CONSTRAINT IF EXISTS pixels_provider_check;
ALTER TABLE pixels ADD CONSTRAINT pixels_provider_check CHECK (provider IN ('meta','tiktok','snapchat','pinterest','google_ads','ga4','taboola','kwai'));
