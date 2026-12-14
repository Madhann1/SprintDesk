const express = require('express');
const { body, param } = require('express-validator');
const {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
} = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { TASK_PRIORITIES, TASK_STATUSES } = require('../models/Task');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorizeRoles('Admin', 'Project Manager'),
  [
    body('title')
      .trim()
      .notEmpty()
      .withMessage('Task title is required')
      .isLength({ min: 2, max: 150 })
      .withMessage('Task title must be between 2 and 150 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 3000 })
      .withMessage('Description cannot exceed 3000 characters'),
    body('project').notEmpty().withMessage('Project ID is required').isMongoId().withMessage('Invalid project ID'),
    body('assignedTo').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid assignee ID'),
    body('priority').optional().isIn(TASK_PRIORITIES).withMessage('Invalid task priority'),
    body('status').optional().isIn(TASK_STATUSES).withMessage('Invalid task status'),
    body('dueDate').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Valid due date is required'),
  ],
  validateRequest,
  createTask
);

router.get('/', getTasks);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid task ID')],
  validateRequest,
  getTaskById
);

router.put(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  [
    param('id').isMongoId().withMessage('Invalid task ID'),
    body('title')
      .optional()
      .trim()
      .isLength({ min: 2, max: 150 })
      .withMessage('Task title must be between 2 and 150 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 3000 })
      .withMessage('Description cannot exceed 3000 characters'),
    body('assignedTo').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid assignee ID'),
    body('priority').optional().isIn(TASK_PRIORITIES).withMessage('Invalid task priority'),
    body('status').optional().isIn(TASK_STATUSES).withMessage('Invalid task status'),
    body('dueDate').optional({ nullable: true, checkFalsy: true }).isISO8601().withMessage('Valid due date is required'),
  ],
  validateRequest,
  updateTask
);

router.patch(
  '/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid task ID'),
    body('status').notEmpty().withMessage('Status is required').isIn(TASK_STATUSES).withMessage('Invalid task status'),
  ],
  validateRequest,
  updateTaskStatus
);

router.delete(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  [param('id').isMongoId().withMessage('Invalid task ID')],
  validateRequest,
  deleteTask
);

module.exports = router;
