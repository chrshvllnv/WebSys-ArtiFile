const prisma = require('../config/prisma');
const { AppError } = require('../middleware/error');
const { logActivity } = require('../utils/activity');
const {
  borrowingCreateSchema,
  borrowingUpdateSchema,
  borrowingStatusSchema,
  borrowingReturnSchema,
  borrowingListQuerySchema,
  borrowingIdSchema
} = require('../validators/borrowing');

const BORROWING_SELECT = {
  id: true,
  transactionCode: true,
  borrowerName: true,
  borrowerIdNumber: true,
  departmentOrganization: true,
  contactInformation: true,
  equipmentName: true,
  equipmentAssetNumber: true,
  equipmentCategory: true,
  quantityBorrowed: true,
  conditionBeforeRelease: true,
  approvalAt: true,
  releasedAt: true,
  expectedReturnAt: true,
  purposeOfBorrowing: true,
  additionalRemarks: true,
  status: true,
  recordedAt: true,
  recordingDurationSeconds: true,
  targetAchieved: true,
  actualReturnAt: true,
  conditionUponReturn: true,
  returnRemarks: true,
  recordedBy: { select: { id: true, email: true } },
  returnConfirmedBy: { select: { id: true, email: true } },
  createdAt: true,
  updatedAt: true
};

function asDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError('Invalid date value.', 400);
  return date;
}

function normalizeOptionalString(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text.length ? text : null;
}

function computeDuration(approvalAt, recordedAt) {
  const diff = Math.floor((recordedAt.getTime() - approvalAt.getTime()) / 1000);
  if (diff < 0) throw new AppError('Recording time cannot be earlier than approval time.', 400);
  return diff;
}

function effectiveStatus(item, now = new Date()) {
  if (item.status === 'RECORDED' || item.status === 'RELEASED') {
    if (item.expectedReturnAt < now) return 'OVERDUE';
  }
  return item.status;
}

function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return { minutes: mins, seconds: secs, label: mins + "m " + secs + "s" };
}

function serialize(item, now = new Date()) {
  const status = effectiveStatus(item, now);
  return {
    ...item,
    status,
    duration: formatDuration(item.recordingDurationSeconds),
    targetLabel: item.targetAchieved ? 'Target Achieved' : 'Target Not Achieved'
  };
}

async function generateTransactionCode(tx, date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const prefix = `EBT-${y}${m}${d}-`;
  const last = await tx.equipmentBorrowingTransaction.findFirst({
    where: { transactionCode: { startsWith: prefix } },
    orderBy: { transactionCode: 'desc' },
    select: { transactionCode: true }
  });
  let seq = 1;
  if (last && last.transactionCode) {
    const tail = Number(String(last.transactionCode).slice(-3));
    if (Number.isFinite(tail)) seq = tail + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

async function createAudit(tx, { transactionId, actorId, action, details, previousValues = null, updatedValues = null }) {
  return tx.equipmentBorrowingAuditLog.create({
    data: { transactionId, actorId, action, details, previousValues, updatedValues }
  });
}

function transactionSnapshot(item) {
  return {
    transactionCode: item.transactionCode,
    borrowerName: item.borrowerName,
    borrowerIdNumber: item.borrowerIdNumber,
    departmentOrganization: item.departmentOrganization,
    contactInformation: item.contactInformation,
    equipmentName: item.equipmentName,
    equipmentAssetNumber: item.equipmentAssetNumber,
    equipmentCategory: item.equipmentCategory,
    quantityBorrowed: item.quantityBorrowed,
    conditionBeforeRelease: item.conditionBeforeRelease,
    approvalAt: item.approvalAt,
    releasedAt: item.releasedAt,
    expectedReturnAt: item.expectedReturnAt,
    purposeOfBorrowing: item.purposeOfBorrowing,
    additionalRemarks: item.additionalRemarks,
    status: item.status,
    actualReturnAt: item.actualReturnAt,
    conditionUponReturn: item.conditionUponReturn,
    returnRemarks: item.returnRemarks
  };
}

async function getSummary() {
  const now = new Date();
  const [total, recorded, released, returned, overdue, eligible, withinTarget] = await Promise.all([
    prisma.equipmentBorrowingTransaction.count(),
    prisma.equipmentBorrowingTransaction.count({ where: { status: 'RECORDED', expectedReturnAt: { gte: now } } }),
    prisma.equipmentBorrowingTransaction.count({ where: { status: 'RELEASED', expectedReturnAt: { gte: now } } }),
    prisma.equipmentBorrowingTransaction.count({ where: { status: 'RETURNED' } }),
    prisma.equipmentBorrowingTransaction.count({ where: { status: { in: ['RECORDED', 'RELEASED', 'OVERDUE'] }, expectedReturnAt: { lt: now } } }),
    prisma.equipmentBorrowingTransaction.findMany({ select: { recordingDurationSeconds: true, targetAchieved: true } })
  ]);

  const totalEligible = eligible.length;
  const within5 = eligible.filter((i) => i.targetAchieved).length;
  const exceeding5 = totalEligible - within5;
  const avgSeconds = totalEligible
    ? Math.round(eligible.reduce((sum, i) => sum + Number(i.recordingDurationSeconds || 0), 0) / totalEligible)
    : 0;
  const rate = totalEligible ? Math.round((within5 / totalEligible) * 1000) / 10 : 0;

  return {
    cards: {
      totalTransactions: total,
      pendingRecordEntries: 0,
      successfullyRecordedTransactions: total,
      currentlyBorrowedEquipment: released + overdue,
      returnedEquipment: returned,
      overdueTransactions: overdue
    },
    performance: {
      totalRecordedTransactions: totalEligible,
      withinFiveMinutes: within5,
      exceedingFiveMinutes: exceeding5,
      averageRecordingSeconds: avgSeconds,
      averageRecordingLabel: formatDuration(avgSeconds).label,
      targetAchievementRate: rate
    }
  };
}

async function listTransactions(req, res) {
  const query = borrowingListQuerySchema.parse(req.query);
  const now = new Date();
  const where = {};

  if (query.search) {
    where.OR = [
      { transactionCode: { contains: query.search, mode: 'insensitive' } },
      { borrowerName: { contains: query.search, mode: 'insensitive' } },
      { borrowerIdNumber: { contains: query.search, mode: 'insensitive' } },
      { equipmentName: { contains: query.search, mode: 'insensitive' } },
      { equipmentAssetNumber: { contains: query.search, mode: 'insensitive' } }
    ];
  }
  if (query.borrower) where.borrowerName = { contains: query.borrower, mode: 'insensitive' };
  if (query.equipment) where.equipmentName = { contains: query.equipment, mode: 'insensitive' };
  if (query.dateFrom || query.dateTo) {
    where.recordedAt = {};
    if (query.dateFrom) where.recordedAt.gte = asDate(query.dateFrom);
    if (query.dateTo) {
      const to = asDate(query.dateTo);
      to.setHours(23, 59, 59, 999);
      where.recordedAt.lte = to;
    }
  }
  if (query.status === 'OVERDUE') {
    where.status = { in: ['RECORDED', 'RELEASED', 'OVERDUE'] };
    where.expectedReturnAt = { lt: now };
  } else if (query.status) {
    where.status = query.status;
    if (query.status === 'RECORDED' || query.status === 'RELEASED') {
      where.expectedReturnAt = { gte: now };
    }
  }

  const [items, total, summary] = await Promise.all([
    prisma.equipmentBorrowingTransaction.findMany({
      where,
      orderBy: { recordedAt: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      select: BORROWING_SELECT
    }),
    prisma.equipmentBorrowingTransaction.count({ where }),
    getSummary()
  ]);

  return res.status(200).json({
    success: true,
    data: items.map((item) => serialize(item, now)),
    meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    summary
  });
}

async function getTransaction(req, res) {
  const { id } = borrowingIdSchema.parse(req.params);
  const item = await prisma.equipmentBorrowingTransaction.findUnique({
    where: { id },
    select: {
      ...BORROWING_SELECT,
      auditLogs: {
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, email: true } } }
      }
    }
  });
  if (!item) throw new AppError('Borrowing transaction not found.', 404);
  return res.status(200).json({ success: true, data: serialize(item) });
}

async function createTransaction(req, res) {
  const body = borrowingCreateSchema.parse(req.body);
  const approvalAt = asDate(body.approvalAt);
  const releasedAt = asDate(body.releasedAt);
  const expectedReturnAt = asDate(body.expectedReturnAt);
  const recordedAt = new Date();
  const recordingDurationSeconds = computeDuration(approvalAt, recordedAt);
  const targetAchieved = recordingDurationSeconds <= 300;

  const created = await prisma.$transaction(async (tx) => {
    const transactionCode = await generateTransactionCode(tx, recordedAt);
    const item = await tx.equipmentBorrowingTransaction.create({
      data: {
        transactionCode,
        borrowerName: body.borrowerName.trim(),
        borrowerIdNumber: body.borrowerIdNumber.trim(),
        departmentOrganization: body.departmentOrganization.trim(),
        contactInformation: body.contactInformation.trim(),
        equipmentName: body.equipmentName.trim(),
        equipmentAssetNumber: body.equipmentAssetNumber.trim(),
        equipmentCategory: body.equipmentCategory.trim(),
        quantityBorrowed: body.quantityBorrowed,
        conditionBeforeRelease: body.conditionBeforeRelease,
        approvalAt,
        releasedAt,
        expectedReturnAt,
        purposeOfBorrowing: body.purposeOfBorrowing.trim(),
        additionalRemarks: normalizeOptionalString(body.additionalRemarks),
        status: body.status || 'RECORDED',
        recordedAt,
        recordingDurationSeconds,
        targetAchieved,
        recordedById: req.user.id
      },
      select: BORROWING_SELECT
    });

    await createAudit(tx, {
      transactionId: item.id,
      actorId: req.user.id,
      action: 'CREATE_BORROWING_TRANSACTION',
      details: `Recorded borrowing transaction ${item.transactionCode}.`,
      updatedValues: transactionSnapshot(item)
    });

    return item;
  });

  await logActivity({
    actorId: req.user.id,
    action: 'CREATE_BORROWING_TRANSACTION',
    entityType: 'EQUIPMENT_BORROWING_TRANSACTION',
    entityId: created.id,
    details: `Recorded equipment borrowing transaction ${created.transactionCode}.`,
    req
  });

  return res.status(201).json({
    success: true,
    message: targetAchieved
      ? 'Borrowing transaction saved. Recording target achieved.'
      : 'Borrowing transaction saved. Recording exceeded the 5-minute target.',
    data: serialize(created)
  });
}

async function updateTransaction(req, res) {
  const { id } = borrowingIdSchema.parse(req.params);
  const body = borrowingUpdateSchema.parse(req.body);
  const existing = await prisma.equipmentBorrowingTransaction.findUnique({ where: { id }, select: BORROWING_SELECT });
  if (!existing) throw new AppError('Borrowing transaction not found.', 404);
  if (existing.status === 'RETURNED') throw new AppError('Returned transactions cannot be edited. Create a new record if needed.', 400);

  const approvalAt = body.approvalAt ? asDate(body.approvalAt) : existing.approvalAt;
  const releasedAt = body.releasedAt ? asDate(body.releasedAt) : existing.releasedAt;
  const expectedReturnAt = body.expectedReturnAt ? asDate(body.expectedReturnAt) : existing.expectedReturnAt;
  const recordingDurationSeconds = computeDuration(approvalAt, existing.recordedAt);
  const targetAchieved = recordingDurationSeconds <= 300;

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.equipmentBorrowingTransaction.update({
      where: { id },
      data: {
        borrowerName: body.borrowerName !== undefined ? body.borrowerName.trim() : existing.borrowerName,
        borrowerIdNumber: body.borrowerIdNumber !== undefined ? body.borrowerIdNumber.trim() : existing.borrowerIdNumber,
        departmentOrganization: body.departmentOrganization !== undefined ? body.departmentOrganization.trim() : existing.departmentOrganization,
        contactInformation: body.contactInformation !== undefined ? body.contactInformation.trim() : existing.contactInformation,
        equipmentName: body.equipmentName !== undefined ? body.equipmentName.trim() : existing.equipmentName,
        equipmentAssetNumber: body.equipmentAssetNumber !== undefined ? body.equipmentAssetNumber.trim() : existing.equipmentAssetNumber,
        equipmentCategory: body.equipmentCategory !== undefined ? body.equipmentCategory.trim() : existing.equipmentCategory,
        quantityBorrowed: body.quantityBorrowed !== undefined ? body.quantityBorrowed : existing.quantityBorrowed,
        conditionBeforeRelease: body.conditionBeforeRelease !== undefined ? body.conditionBeforeRelease : existing.conditionBeforeRelease,
        approvalAt,
        releasedAt,
        expectedReturnAt,
        purposeOfBorrowing: body.purposeOfBorrowing !== undefined ? body.purposeOfBorrowing.trim() : existing.purposeOfBorrowing,
        additionalRemarks: body.additionalRemarks !== undefined ? normalizeOptionalString(body.additionalRemarks) : existing.additionalRemarks,
        recordingDurationSeconds,
        targetAchieved
      },
      select: BORROWING_SELECT
    });

    await createAudit(tx, {
      transactionId: item.id,
      actorId: req.user.id,
      action: 'UPDATE_BORROWING_TRANSACTION',
      details: `Updated borrowing transaction ${item.transactionCode}.`,
      previousValues: transactionSnapshot(existing),
      updatedValues: transactionSnapshot(item)
    });

    return item;
  });

  await logActivity({
    actorId: req.user.id,
    action: 'UPDATE_BORROWING_TRANSACTION',
    entityType: 'EQUIPMENT_BORROWING_TRANSACTION',
    entityId: updated.id,
    details: `Updated equipment borrowing transaction ${updated.transactionCode}.`,
    req
  });

  return res.status(200).json({ success: true, message: 'Borrowing transaction updated.', data: serialize(updated) });
}

async function updateStatus(req, res) {
  const { id } = borrowingIdSchema.parse(req.params);
  const body = borrowingStatusSchema.parse(req.body);
  const existing = await prisma.equipmentBorrowingTransaction.findUnique({ where: { id }, select: BORROWING_SELECT });
  if (!existing) throw new AppError('Borrowing transaction not found.', 404);
  if (body.status === 'RETURNED') throw new AppError('Use the return confirmation form to mark equipment as returned.', 400);
  if (existing.status === 'RETURNED') throw new AppError('Returned transactions cannot change status.', 400);

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.equipmentBorrowingTransaction.update({
      where: { id },
      data: { status: body.status },
      select: BORROWING_SELECT
    });
    await createAudit(tx, {
      transactionId: item.id,
      actorId: req.user.id,
      action: 'UPDATE_BORROWING_STATUS',
      details: `Changed status of ${item.transactionCode} from ${existing.status} to ${body.status}.`,
      previousValues: { status: existing.status },
      updatedValues: { status: body.status }
    });
    return item;
  });

  await logActivity({
    actorId: req.user.id,
    action: 'UPDATE_BORROWING_STATUS',
    entityType: 'EQUIPMENT_BORROWING_TRANSACTION',
    entityId: updated.id,
    details: `Updated borrowing status for ${updated.transactionCode} to ${body.status}.`,
    req
  });

  return res.status(200).json({ success: true, message: 'Borrowing status updated.', data: serialize(updated) });
}

async function confirmReturn(req, res) {
  const { id } = borrowingIdSchema.parse(req.params);
  const body = borrowingReturnSchema.parse(req.body);
  const existing = await prisma.equipmentBorrowingTransaction.findUnique({ where: { id }, select: BORROWING_SELECT });
  if (!existing) throw new AppError('Borrowing transaction not found.', 404);
  if (existing.status === 'RETURNED') throw new AppError('This transaction has already been marked as returned.', 400);

  const actualReturnAt = asDate(body.actualReturnAt);
  if (actualReturnAt < existing.releasedAt) throw new AppError('Actual return time cannot be earlier than release time.', 400);

  const updated = await prisma.$transaction(async (tx) => {
    const item = await tx.equipmentBorrowingTransaction.update({
      where: { id },
      data: {
        status: 'RETURNED',
        actualReturnAt,
        conditionUponReturn: body.conditionUponReturn,
        returnRemarks: normalizeOptionalString(body.returnRemarks),
        returnConfirmedById: req.user.id
      },
      select: BORROWING_SELECT
    });
    await createAudit(tx, {
      transactionId: item.id,
      actorId: req.user.id,
      action: 'CONFIRM_EQUIPMENT_RETURN',
      details: `Confirmed equipment return for ${item.transactionCode}.`,
      previousValues: { status: existing.status, actualReturnAt: existing.actualReturnAt, conditionUponReturn: existing.conditionUponReturn, returnRemarks: existing.returnRemarks },
      updatedValues: { status: 'RETURNED', actualReturnAt: item.actualReturnAt, conditionUponReturn: item.conditionUponReturn, returnRemarks: item.returnRemarks, returnConfirmedById: req.user.id }
    });
    return item;
  });

  await logActivity({
    actorId: req.user.id,
    action: 'CONFIRM_EQUIPMENT_RETURN',
    entityType: 'EQUIPMENT_BORROWING_TRANSACTION',
    entityId: updated.id,
    details: `Confirmed equipment return for ${updated.transactionCode}.`,
    req
  });

  return res.status(200).json({ success: true, message: 'Equipment return confirmed.', data: serialize(updated) });
}

async function getBorrowingSummary(req, res) {
  const summary = await getSummary();
  return res.status(200).json({ success: true, data: summary });
}

module.exports = {
  listTransactions,
  getTransaction,
  createTransaction,
  updateTransaction,
  updateStatus,
  confirmReturn,
  getBorrowingSummary
};
