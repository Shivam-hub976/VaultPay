export const errorHandler = (err, req, res, next) => {
  // Handle malformed JSON payloads sent by clients
  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON in request body.',
    });
  }

  // Handle CORS rejections
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({
      success: false,
      message: 'Origin not allowed by CORS policy.',
    });
  }

  // Handle invalid MongoDB ObjectId strings (prevents server crash on malformed IDs)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'resource'} identifier format.`,
    });
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      errors,
    });
  }

  // Handle MongoDB unique index violations
  if (err.code === 11000) {
    const duplicateField = Object.keys(err.keyValue || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `A record with that ${duplicateField} already exists.`,
    });
  }

  // Handle known operational errors thrown via AppError
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  // Unexpected internal failure: log internally, never expose stack trace to client
  console.error('[VaultPay Unhandled Error]', {
    method: req.method,
    url: req.originalUrl,
    message: err.message,
    ...(process.env.NODE_ENV !== 'production' ? { stack: err.stack } : {}),
  });

  return res.status(500).json({
    success: false,
    message: 'An unexpected internal server error occurred.',
  });
};