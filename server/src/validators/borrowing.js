const { z } = require('zod');

const conditionEnum = z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'DAMAGED']);
const statusEnum = z.enum(['RECORDED', 'RELEASED', 'RETURNED', 'OVERDUE']);

const base = {
  borrowerName: z.string().trim().min(1, 'Borrower name is required.').max(200),
  borrowerIdNumber: z.string().trim().min(1, 'Student/Employee ID is required.').max(100),
  departmentOrganization: z.string().trim().min(1, 'Department/Organization is required.').max(200),
  contactInformation: z.string().trim().min(1, 'Contact information is required.').max(200),
  equipmentName: z.string().trim().min(1, 'Equipment name is required.').max(200),
  equipmentAssetNumber: z.string().trim().min(1, 'Equipment ID/Asset Number is required.').max(100),
  equipmentCategory: z.string().trim().min(1, 'Equipment category is required.').max(100),
  quantityBorrowed: z.coerce.number().int().min(1, 'Quantity must be at least 1.').max(9999),
  conditionBeforeRelease: conditionEnum,
  approvalAt: z.string().min(1, 'Approval date is required.'),
  releasedAt: z.string().min(1, 'Release date and time is required.'),
  expectedReturnAt: z.string().min(1, 'Expected return date is required.'),
  purposeOfBorrowing: z.string().trim().min(1, 'Purpose of borrowing is required.').max(1000),
  additionalRemarks: z.string().trim().max(1000).optional().nullable(),
  status: z.enum(['RECORDED', 'RELEASED']).optional()
};

const borrowingCreateSchema = z.object(base);

const borrowingUpdateSchema = z.object({
  borrowerName: base.borrowerName.optional(),
  borrowerIdNumber: base.borrowerIdNumber.optional(),
  departmentOrganization: base.departmentOrganization.optional(),
  contactInformation: base.contactInformation.optional(),
  equipmentName: base.equipmentName.optional(),
  equipmentAssetNumber: base.equipmentAssetNumber.optional(),
  equipmentCategory: base.equipmentCategory.optional(),
  quantityBorrowed: base.quantityBorrowed.optional(),
  conditionBeforeRelease: conditionEnum.optional(),
  approvalAt: base.approvalAt.optional(),
  releasedAt: base.releasedAt.optional(),
  expectedReturnAt: base.expectedReturnAt.optional(),
  purposeOfBorrowing: base.purposeOfBorrowing.optional(),
  additionalRemarks: base.additionalRemarks
}).refine((v) => Object.keys(v).length > 0, { message: 'No fields to update.' });

const borrowingStatusSchema = z.object({
  status: z.enum(['RECORDED', 'RELEASED', 'OVERDUE'])
});

const borrowingReturnSchema = z.object({
  actualReturnAt: z.string().min(1, 'Actual return date and time is required.'),
  conditionUponReturn: conditionEnum,
  returnRemarks: z.string().trim().max(1000).optional().nullable()
});

const borrowingListQuerySchema = z.object({
  search: z.string().trim().optional(),
  borrower: z.string().trim().optional(),
  equipment: z.string().trim().optional(),
  status: statusEnum.optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10)
});

const borrowingIdSchema = z.object({
  id: z.string().uuid('Invalid borrowing transaction identifier.')
});

module.exports = {
  borrowingCreateSchema,
  borrowingUpdateSchema,
  borrowingStatusSchema,
  borrowingReturnSchema,
  borrowingListQuerySchema,
  borrowingIdSchema
};
