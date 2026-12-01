-- Cultural group branding used by the public landing page.
ALTER TABLE "CulturalGroup" ADD COLUMN "description" TEXT;
ALTER TABLE "CulturalGroup" ADD COLUMN "logoUrl" TEXT;

-- Structured performer profile data and its generated one-page PDF.
CREATE TABLE "PerformerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PerformerProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GeneratedCertificate" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "memberFrom" TIMESTAMP(3) NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GeneratedCertificate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PerformerProfile_userId_key" ON "PerformerProfile"("userId");
CREATE INDEX "PerformerProfile_generatedAt_idx" ON "PerformerProfile"("generatedAt");
CREATE UNIQUE INDEX "GeneratedCertificate_userId_key" ON "GeneratedCertificate"("userId");
CREATE INDEX "GeneratedCertificate_issuedAt_idx" ON "GeneratedCertificate"("issuedAt");

ALTER TABLE "PerformerProfile" ADD CONSTRAINT "PerformerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GeneratedCertificate" ADD CONSTRAINT "GeneratedCertificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
