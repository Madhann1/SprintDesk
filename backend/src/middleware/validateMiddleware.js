const { validationResult } = require('express-validator');
const { AppError } = require('../utils/apiResponse');

const validateRequest = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const formatted = result.array().map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return next(new AppError(formatted[0]?.message || 'Validation failed', 400, formatted));
  }
  return next();
};

module.exports = {
  validateRequest,
};
