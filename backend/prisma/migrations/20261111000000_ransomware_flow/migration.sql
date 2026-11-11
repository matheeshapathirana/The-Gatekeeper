-- AlterEnum
ALTER TYPE "IncidentStatus" ADD VALUE 'contained';

-- AlterTable
ALTER TABLE "ransomware_incidents" ADD COLUMN "scenario_id" TEXT NOT NULL,
ADD COLUMN "puzzle_image" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ransomware_incidents_attempt_id_scenario_id_key" ON "ransomware_incidents"("attempt_id", "scenario_id");

-- AddForeignKey
ALTER TABLE "ransomware_incidents" ADD CONSTRAINT "ransomware_incidents_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
