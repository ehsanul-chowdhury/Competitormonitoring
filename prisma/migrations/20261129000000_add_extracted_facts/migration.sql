-- AlterTable
ALTER TABLE "change_events" ADD COLUMN     "extracted_facts" JSONB,
ADD COLUMN     "analysis_key" TEXT;

-- CreateIndex
CREATE INDEX "idx_change_events_analysis_key" ON "change_events"("workspace_id", "analysis_key");
