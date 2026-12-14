const express = require('express');
const { body, param } = require('express-validator');
const {
  createBug,
  getBugs,
  getBugById,
  updateBug,
  updateBugStatus,
  deleteBug,
} = require('../controllers/bugController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { BUG_SEVERITIES, BUG_STATUSES } = require('../models/Bug');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Bug title is required')
      .isLength({ min: 2, max: 150 })
      .withMessage('Bug title must be between 2 and 150 characters'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('Bug description is required')
      .isLength({ max: 3000 })
      .withMessage('Description cannot exceed 3000 characters'),
    body('project').notEmpty().withMessage('Related project is required').isMongoId().withMessage('Invalid project ID'),
    body('assignedTo').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid developer ID'),
    body('severity').optional().isIn(BUG_SEVERITIES).withMessage('Invalid severity'),
    body('status').optional().isIn(BUG_STATUSES).withMessage('Invalid status'),
  ],
  validateRequest,
  createBug
);

router.get('/', getBugs);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid bug ID')],
  validateRequest,
  getBugById
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid bug ID'),
    body('title')
      .optional()
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage('Bug title must be between 2 and 150 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 3000 })
      .withMessage('Description cannot exceed 3000 characters'),
    body('assignedTo').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid developer ID'),
    body('severity').optional().isIn(BUG_SEVERITIES).withMessage('Invalid severity'),
    body('status').optional().isIn(BUG_STATUSES).withMessage('Invalid status'),
  ],
  validateRequest,
  updateBug
);

router.patch(
  '/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid bug ID'),
    body('status').notEmpty().withMessage('Status is required').isIn(BUG_STATUSES).withMessage('Invalid status'),
  ],
  validateRequest,
  updateBugStatus
);

router.delete(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  [param('id').isMongoId().withMessage('Invalid bug ID')],
  validateRequest,
  deleteBug
);

module.exports = router;
