-- CreateEnum
CREATE TYPE "JudgePanelSize" AS ENUM ('THREE', 'FIVE', 'SEVEN', 'NINE');

-- AlterTable
ALTER TABLE "Battle" ADD COLUMN     "judgePanelSize" "JudgePanelSize";

-- AlterTable
ALTER TABLE "judge_scorecards" ADD COLUMN     "vote" "BattleSide";

-- CreateTable
CREATE TABLE "battle_judges" (
    "id" TEXT NOT NULL,
    "battleId" TEXT NOT NULL,
    "judgeAssignmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "battle_judges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "round_results" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "winnerCompetitorId" TEXT NOT NULL,
    "redVotes" INTEGER NOT NULL,
    "blueVotes" INTEGER NOT NULL,
    "finalizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "round_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "battle_results" (
    "id" TEXT NOT NULL,
    "battleId" TEXT NOT NULL,
    "winnerCompetitorId" TEXT NOT NULL,
    "redRoundsWon" INTEGER NOT NULL,
    "blueRoundsWon" INTEGER NOT NULL,
    "finalizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "battle_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "battle_judges_judgeAssignmentId_idx" ON "battle_judges"("judgeAssignmentId");

-- CreateIndex
CREATE UNIQUE INDEX "battle_judges_battleId_judgeAssignmentId_key" ON "battle_judges"("battleId", "judgeAssignmentId");

-- CreateIndex
CREATE UNIQUE INDEX "round_results_roundId_key" ON "round_results"("roundId");

-- CreateIndex
CREATE INDEX "round_results_winnerCompetitorId_idx" ON "round_results"("winnerCompetitorId");

-- CreateIndex
CREATE UNIQUE INDEX "battle_results_battleId_key" ON "battle_results"("battleId");

-- CreateIndex
CREATE INDEX "battle_results_winnerCompetitorId_idx" ON "battle_results"("winnerCompetitorId");

-- AddForeignKey
ALTER TABLE "battle_judges" ADD CONSTRAINT "battle_judges_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "Battle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_judges" ADD CONSTRAINT "battle_judges_judgeAssignmentId_fkey" FOREIGN KEY ("judgeAssignmentId") REFERENCES "judge_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "round_results" ADD CONSTRAINT "round_results_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "Round"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "round_results" ADD CONSTRAINT "round_results_winnerCompetitorId_fkey" FOREIGN KEY ("winnerCompetitorId") REFERENCES "battle_competitors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "Battle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_results" ADD CONSTRAINT "battle_results_winnerCompetitorId_fkey" FOREIGN KEY ("winnerCompetitorId") REFERENCES "battle_competitors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
