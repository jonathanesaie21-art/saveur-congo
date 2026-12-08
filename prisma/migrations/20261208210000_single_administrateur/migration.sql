-- RG12 : un seul Administrateur, garanti par la base (index unique partiel).
-- Impossible à contourner, même par un appel API ou une écriture directe.
CREATE UNIQUE INDEX "User_single_administrateur" ON "User" ("role") WHERE "role" = 'ADMINISTRATEUR';