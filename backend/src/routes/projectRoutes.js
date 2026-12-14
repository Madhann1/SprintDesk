const express = require('express');
const { body, param } = require('express-validator');
const {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { PROJECT_STATUSES } = require('../models/Project');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorizeRoles('Admin', 'Project Manager'),
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Project name is required')
      .isLength({ min: 2, max: 120 })
      .withMessage('Project name must be between 2 and 120 characters'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('Project description is required')
      .isLength({ max: 2000 })
      .withMessage('Description cannot exceed 2000 characters'),
    body('manager').optional().isMongoId().withMessage('Invalid manager ID'),
    body('members').optional().isArray().withMessage('Members must be an array'),
    body('members.*').optional().isMongoId().withMessage('Each member must be a valid user ID'),
    body('startDate').notEmpty().withMessage('Start date is required').isISO8601().withMessage('Valid start date is required'),
    body('dueDate').notEmpty().withMessage('Due date is required').isISO8601().withMessage('Valid due date is required'),
    body('status').optional().isIn(PROJECT_STATUSES).withMessage('Invalid project status'),
  ],
  validateRequest,
  createProject
);

router.get('/', getProjects);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid project ID')],
  validateRequest,
  getProjectById
);

const updateProjectValidators = [
  param('id').isMongoId().withMessage('Invalid project ID'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Project name must be between 2 and 120 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('manager').optional().isMongoId().withMessage('Invalid manager ID'),
  body('members').optional().isArray().withMessage('Members must be an array'),
  body('members.*').optional().isMongoId().withMessage('Each member must be a valid user ID'),
  body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  body('dueDate').optional().isISO8601().withMessage('Valid due date is required'),
  body('status').optional().isIn(PROJECT_STATUSES).withMessage('Invalid project status'),
];

router.put(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  updateProjectValidators,
  validateRequest,
  updateProject
);

router.patch(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  updateProjectValidators,
  validateRequest,
  updateProject
);

router.delete(
  '/:id',
  authorizeRoles('Admin', 'Project Manager'),
  [param('id').isMongoId().withMessage('Invalid project ID')],
  validateRequest,
  deleteProject
);

module.exports = router;
