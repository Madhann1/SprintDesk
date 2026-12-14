const express = require('express');
const { body, param } = require('express-validator');
const {
  getUsers,
  getUserById,
  updateUser,
  updateUserStatus,
} = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { USER_ROLES } = require('../models/User');

const router = express.Router();

router.use(protect);

router.get('/', authorizeRoles('Admin', 'Project Manager'), getUsers);

router.get(
  '/:id',
  authorizeRoles('Admin'),
  [param('id').isMongoId().withMessage('Invalid user ID')],
  validateRequest,
  getUserById
);

router.patch(
  '/:id',
  authorizeRoles('Admin'),
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('role')
      .optional()
      .isIn(USER_ROLES)
      .withMessage('Role must be Admin, Project Manager, or Developer'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Name must be between 2 and 80 characters'),
    body('jobTitle')
      .optional()
      .trim()
      .isLength({ max: 80 })
      .withMessage('Job title cannot exceed 80 characters'),
  ],
  validateRequest,
  updateUser
);

router.patch(
  '/:id/status',
  authorizeRoles('Admin'),
  [
    param('id').isMongoId().withMessage('Invalid user ID'),
    body('isActive').isBoolean().withMessage('isActive must be a boolean'),
  ],
  validateRequest,
  updateUserStatus
);

module.exports = router;
