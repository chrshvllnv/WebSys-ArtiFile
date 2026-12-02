-- CreateEnum
CREATE TYPE "BorrowingStatus" AS ENUM ('RECORDED', 'RELEASED', 'RETURNED', 'OVERDUE');

-- CreateEnum
CREATE TYPE "BorrowingCondition" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED');

-- CreateTable
CREATE TABLE "EquipmentBorrowingTransaction" (
    "id" TEXT NOT NULL,
    "transactionCode" TEXT NOT NULL,
    "borrowerName" TEXT NOT NULL,
    "borrowerIdNumber" TEXT NOT NULL,
    "departmentOrganization" TEXT NOT NULL,
    "contactInformation" TEXT NOT NULL,
    "equipmentName" TEXT NOT NULL,
    "equipmentAssetNumber" TEXT NOT NULL,
    "equipmentCategory" TEXT NOT NULL,
    "quantityBorrowed" INTEGER NOT NULL,
    "conditionBeforeRelease" "BorrowingCondition" NOT NULL,
    "approvalAt" TIMESTAMP(3) NOT NULL,
    "releasedAt" TIMESTAMP(3) NOT NULL,
    "expectedReturnAt" TIMESTAMP(3) NOT NULL,
    "purposeOfBorrowing" TEXT NOT NULL,
    "additionalRemarks" TEXT,
    "status" "BorrowingStatus" NOT NULL DEFAULT 'RECORDED',
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recordingDurationSeconds" INTEGER NOT NULL,
    "targetAchieved" BOOLEAN NOT NULL,
    "recordedById" TEXT NOT NULL,
    "actualReturnAt" TIMESTAMP(3),
    "conditionUponReturn" "BorrowingCondition",
    "returnRemarks" TEXT,
    "returnConfirmedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EquipmentBorrowingTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentBorrowingAuditLog" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "details" TEXT,
    "previousValues" JSONB,
    "updatedValues" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentBorrowingAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EquipmentBorrowingTransaction_transactionCode_key" ON "EquipmentBorrowingTransaction"("transactionCode");
CREATE INDEX "EquipmentBorrowingTransaction_status_idx" ON "EquipmentBorrowingTransaction"("status");
CREATE INDEX "EquipmentBorrowingTransaction_recordedAt_idx" ON "EquipmentBorrowingTransaction"("recordedAt");
CREATE INDEX "EquipmentBorrowingTransaction_approvalAt_idx" ON "EquipmentBorrowingTransaction"("approvalAt");
CREATE INDEX "EquipmentBorrowingTransaction_expectedReturnAt_idx" ON "EquipmentBorrowingTransaction"("expectedReturnAt");
CREATE INDEX "EquipmentBorrowingTransaction_borrowerName_idx" ON "EquipmentBorrowingTransaction"("borrowerName");
CREATE INDEX "EquipmentBorrowingTransaction_equipmentName_idx" ON "EquipmentBorrowingTransaction"("equipmentName");
CREATE INDEX "EquipmentBorrowingTransaction_recordedById_idx" ON "EquipmentBorrowingTransaction"("recordedById");
CREATE INDEX "EquipmentBorrowingAuditLog_transactionId_createdAt_idx" ON "EquipmentBorrowingAuditLog"("transactionId", "createdAt");
CREATE INDEX "EquipmentBorrowingAuditLog_actorId_idx" ON "EquipmentBorrowingAuditLog"("actorId");
CREATE INDEX "EquipmentBorrowingAuditLog_action_idx" ON "EquipmentBorrowingAuditLog"("action");

-- AddForeignKey
ALTER TABLE "EquipmentBorrowingTransaction" ADD CONSTRAINT "EquipmentBorrowingTransaction_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EquipmentBorrowingTransaction" ADD CONSTRAINT "EquipmentBorrowingTransaction_returnConfirmedById_fkey" FOREIGN KEY ("returnConfirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EquipmentBorrowingAuditLog" ADD CONSTRAINT "EquipmentBorrowingAuditLog_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "EquipmentBorrowingTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EquipmentBorrowingAuditLog" ADD CONSTRAINT "EquipmentBorrowingAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
