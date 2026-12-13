export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res) {
  res.status(404).json({ message: 'Endpoint not found' });
}

export function errorHandler(err, req, res, _next) {
  const status = err.status || err.statusCode || (err.name === 'ValidationError' ? 422 : 500);
  if (status >= 500) console.error('[error]', err);
  const body = { message: err.message || 'Something went wrong' };
  if (err.details) body.details = err.details;
  if (err.name === 'ValidationError') {
    body.message = 'Some fields are not valid';
    body.details = Object.fromEntries(
      Object.entries(err.errors || {}).map(([k, v]) => [k, v.message])
    );
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'This record already exists', details: err.keyValue });
  }
  res.status(status).json(body);
}
