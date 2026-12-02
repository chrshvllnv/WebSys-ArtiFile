const express = require('express');
const borrowing = require('../controllers/borrowing.controller');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/rbac');
const { asyncHandler } = require('../middleware/error');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/summary', asyncHandler(borrowing.getBorrowingSummary));
router.get('/', asyncHandler(borrowing.listTransactions));
router.post('/', asyncHandler(borrowing.createTransaction));
router.get('/:id', asyncHandler(borrowing.getTransaction));
router.put('/:id', asyncHandler(borrowing.updateTransaction));
router.put('/:id/status', asyncHandler(borrowing.updateStatus));
router.post('/:id/return', asyncHandler(borrowing.confirmReturn));

module.exports = router;
