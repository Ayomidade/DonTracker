export function sendSuccess(res, data = null, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(res, message = 'An error occurred', statusCode = 500, errors = null) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
}

export function notFoundHandler(req, res) {
  return sendError(res, 'Route not found', 404);
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode = Number(error.statusCode || error.status) || 500;
  const message = statusCode >= 500 ? 'An internal server error occurred' : error.message;
  if (statusCode >= 500) console.error(error);
  return sendError(res, message, statusCode);
}
