-- Remove the test and demo student accounts that were used during QA and
-- deployment verification. Related profile, application, document, and
-- notification rows are removed automatically through the existing cascades.
--
-- Stored files and activity-log entries that reference these applicants are
-- cleaned up explicitly because they are not tied to the user by a foreign key.

WITH target_users AS (
  SELECT u.id
  FROM "User" u
  WHERE u.role = 'STUDENT'
    AND u.email IN (
      '22-04006@g.batstate-u.edu.ph',      -- Keon
      '22-00000@g.batstate-u.edu.ph',      -- Zeddo Monterey
      'uitest729426@g.batstate-u.edu.ph',  -- UI Test Student
      'uitest524702@g.batstate-u.edu.ph',  -- UI Test Student
      'verify598745@g.batstate-u.edu.ph',  -- Vercel Verification Student
      'sample.student@g.batstate-u.edu.ph' -- John Monterey (sample/demo student)
    )
),
target_profiles AS (
  SELECT sp.id
  FROM "StudentProfile" sp
  JOIN target_users tu ON tu.id = sp."userId"
),
target_applications AS (
  SELECT a.id
  FROM "Application" a
  JOIN target_users tu ON tu.id = a."userId"
),
target_file_keys AS (
  SELECT d."currentFileKey" AS file_key
  FROM "Document" d
  JOIN target_applications ta ON ta.id = d."applicationId"
  WHERE d."currentFileKey" IS NOT NULL

  UNION

  SELECT h."fileKey"
  FROM "DocumentSubmissionHistory" h
  JOIN "Document" d ON d.id = h."documentId"
  JOIN target_applications ta ON ta.id = d."applicationId"

  UNION

  SELECT pp."fileKey"
  FROM "PerformerProfile" pp
  JOIN target_users tu ON tu.id = pp."userId"

  UNION

  SELECT gc."fileKey"
  FROM "GeneratedCertificate" gc
  JOIN target_users tu ON tu.id = gc."userId"
),
deleted_files AS (
  DELETE FROM "StoredFile"
  WHERE "key" IN (SELECT file_key FROM target_file_keys)
),
deleted_logs AS (
  DELETE FROM "ActivityLog"
  WHERE "applicantId" IN (SELECT id::text FROM target_profiles)
)
DELETE FROM "User"
WHERE id IN (SELECT id FROM target_users);
