-- Photo principale d'une fiche (issue #35)
ALTER TABLE "Media" ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;