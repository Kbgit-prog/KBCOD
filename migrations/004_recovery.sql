-- Jeton de récupération unique par formulaire abandonné (lien + remise de relance).
SET search_path TO kbcod;
CREATE UNIQUE INDEX IF NOT EXISTS abandoned_recovery_token ON abandoned(recovery_token) WHERE recovery_token IS NOT NULL;
