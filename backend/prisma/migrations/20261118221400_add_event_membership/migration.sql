-- CreateEnum
CREATE TYPE "EventMembershipRole" AS ENUM ('ORGANIZER', 'JUDGE', 'STAFF', 'ATHLETE');

-- CreateEnum
CREATE TYPE "OrganizerLevel" AS ENUM ('OWNER', 'COLLABORATOR');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');

-- CreateTable
CREATE TABLE "event_memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "role" "EventMembershipRole" NOT NULL,
    "organizerLevel" "OrganizerLevel",
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_memberships_eventId_role_status_idx" ON "event_memberships"("eventId", "role", "status");

-- CreateIndex
CREATE INDEX "event_memberships_userId_status_idx" ON "event_memberships"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "event_memberships_userId_eventId_key" ON "event_memberships"("userId", "eventId");

-- AddForeignKey
ALTER TABLE "event_memberships" ADD CONSTRAINT "event_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_memberships" ADD CONSTRAINT "event_memberships_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ensure organizerLevel is only used by ORGANIZER memberships
ALTER TABLE "event_memberships"
ADD CONSTRAINT "event_memberships_organizer_level_check"
CHECK (
    (
        "role" = 'ORGANIZER'
        AND "organizerLevel" IS NOT NULL
    )
    OR
    (
        "role" <> 'ORGANIZER'
        AND "organizerLevel" IS NULL
    )
);

-- Ensure only one active OWNER exists per event
CREATE UNIQUE INDEX "event_memberships_one_active_owner_per_event"
ON "event_memberships" ("eventId")
WHERE
    "role" = 'ORGANIZER'
    AND "organizerLevel" = 'OWNER'
    AND "status" = 'ACTIVE';