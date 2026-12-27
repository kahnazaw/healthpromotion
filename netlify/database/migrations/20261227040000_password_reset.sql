-- One unused reset link per user. Only a hash of the link's token is stored.
CREATE TABLE "passwordResets" (
  "userId" uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  "tokenHash" text NOT NULL UNIQUE,
  "expiresAt" double precision NOT NULL
);

-- Emergency codes for the super admin that were already used, as hashes.
CREATE TABLE "usedRecoveryCodes" (
  "codeHash" text PRIMARY KEY
);
