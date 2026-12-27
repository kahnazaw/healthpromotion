-- Column names match the field names used by the app, so rows need no mapping.
CREATE TABLE users (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "passwordHash" text NOT NULL
);

CREATE TABLE sessions (
  "tokenHash" text PRIMARY KEY,
  "userId" uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  "expiresAt" double precision NOT NULL
);
CREATE INDEX sessions_user ON sessions ("userId");

CREATE TABLE "userProfiles" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  "userId" uuid NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('super_admin', 'admin', 'user')),
  "healthCenterName" text NOT NULL,
  phone text,
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  "approvedBy" uuid REFERENCES users ON DELETE SET NULL,
  "approvedAt" double precision,
  "rejectionReason" text
);
-- At most one super admin, whatever happens at the same moment.
CREATE UNIQUE INDEX one_super_admin ON "userProfiles" (role) WHERE role = 'super_admin';

CREATE TABLE "healthCenters" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  name text NOT NULL,
  location text NOT NULL,
  phone text NOT NULL,
  "isActive" boolean NOT NULL DEFAULT true
);

CREATE TABLE campaigns (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  title text NOT NULL,
  description text NOT NULL,
  "startDate" double precision NOT NULL,
  "endDate" double precision NOT NULL,
  "healthCenterId" uuid NOT NULL REFERENCES "healthCenters",
  "targetAudience" text NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed')),
  "createdBy" uuid NOT NULL REFERENCES users
);
CREATE INDEX campaigns_center ON campaigns ("healthCenterId");

CREATE TABLE activities (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  "campaignId" uuid REFERENCES campaigns ON DELETE SET NULL,
  "activityType" text NOT NULL,
  date double precision NOT NULL,
  location text NOT NULL,
  attendees integer NOT NULL,
  notes text,
  "createdBy" uuid NOT NULL REFERENCES users
);
CREATE INDEX activities_campaign ON activities ("campaignId");

CREATE TABLE posters (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  title text NOT NULL,
  description text NOT NULL,
  prompt text NOT NULL,
  "campaignId" uuid REFERENCES campaigns ON DELETE SET NULL,
  "createdBy" uuid NOT NULL REFERENCES users,
  "isPinned" boolean NOT NULL DEFAULT false
);

-- Kept apart, so that listing posters never loads the pictures.
CREATE TABLE "posterImages" (
  "posterId" uuid PRIMARY KEY REFERENCES posters ON DELETE CASCADE,
  "contentType" text NOT NULL,
  bytes bytea NOT NULL
);

CREATE TABLE "posterRatings" (
  "posterId" uuid NOT NULL REFERENCES posters ON DELETE CASCADE,
  "userId" uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  PRIMARY KEY ("posterId", "userId")
);

CREATE TABLE notifications (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  "userId" uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL,
  "isRead" boolean NOT NULL DEFAULT false,
  link text
);
CREATE INDEX notifications_user ON notifications ("userId", "_creationTime" DESC);

CREATE TABLE "monthlyStats" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  year integer NOT NULL,
  "healthCenterId" uuid NOT NULL REFERENCES "healthCenters",
  data text NOT NULL,
  "createdBy" uuid NOT NULL REFERENCES users,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
  "submittedAt" double precision,
  "reviewedBy" uuid REFERENCES users ON DELETE SET NULL,
  "reviewedAt" double precision,
  "reviewNotes" text,
  UNIQUE ("healthCenterId", year, month)
);

CREATE TABLE "weeklyStats" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  week integer NOT NULL CHECK (week BETWEEN 1 AND 53),
  year integer NOT NULL,
  "healthCenterId" uuid NOT NULL REFERENCES "healthCenters",
  data text NOT NULL,
  "createdBy" uuid NOT NULL REFERENCES users,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
  "submittedAt" double precision,
  "reviewedBy" uuid REFERENCES users ON DELETE SET NULL,
  "reviewedAt" double precision,
  "reviewNotes" text,
  UNIQUE ("healthCenterId", year, week)
);

CREATE TABLE "statCategories" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  name text NOT NULL,
  "nameAr" text NOT NULL,
  "order" double precision NOT NULL,
  "isActive" boolean NOT NULL DEFAULT true,
  description text,
  "createdBy" uuid REFERENCES users
);

CREATE TABLE "statTopics" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  "categoryId" uuid NOT NULL REFERENCES "statCategories",
  name text NOT NULL,
  "nameAr" text NOT NULL,
  "order" double precision NOT NULL,
  "isActive" boolean NOT NULL DEFAULT true,
  description text,
  "createdBy" uuid REFERENCES users
);

CREATE TABLE "dailyHealthStats" (
  "_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "_creationTime" double precision NOT NULL DEFAULT floor(extract(epoch FROM clock_timestamp()) * 1000),
  "healthCenterId" uuid NOT NULL REFERENCES "healthCenters",
  "submissionDate" double precision NOT NULL,
  "createdBy" uuid NOT NULL REFERENCES users,
  status text NOT NULL CHECK (status IN ('draft', 'submitted')),
  "submittedAt" double precision,
  data jsonb NOT NULL,
  UNIQUE ("healthCenterId", "submissionDate")
);
CREATE INDEX daily_date ON "dailyHealthStats" ("submissionDate");
