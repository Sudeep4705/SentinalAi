-- CreateEnum
CREATE TYPE "Status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Events" (
    "id" SERIAL NOT NULL,
    "events" JSONB NOT NULL,
    "aiReport" JSONB,
    "status" "Status" NOT NULL,
    "eventDate" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Events_eventDate_key" ON "Events"("eventDate");
