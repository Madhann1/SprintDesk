const express = require('express');
const { body, param } = require('express-validator');
const { addComment, getCommentsByTask } = require('../controllers/commentController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect);

router.post(
  '/:id/comments',
  [
    param('id').isMongoId().withMessage('Invalid task ID'),
    body('content')
      .trim()
      .notEmpty()
      .withMessage('Comment content is required')
      .isLength({ max: 2000 })
      .withMessage('Comment cannot exceed 2000 characters'),
  ],
  validateRequest,
  addComment
);

router.get(
  '/:id/comments',
  [param('id').isMongoId().withMessage('Invalid task ID')],
  validateRequest,
  getCommentsByTask
);

module.exports = router;
