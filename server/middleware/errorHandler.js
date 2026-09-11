import env from '../config/env.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const notFound = (request, response) => {
  response.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: 'Route not found'
    }
  });
};

export const errorHandler = (error, request, response, next) => {
  if (!env.isProduction && !env.isTest) {
    console.error(error);
  }
  const isDuplicateKeyError = error.code === 11000;
  const isValidationError = error.name === 'ValidationError';
  const isCastError = error.name === 'CastError';
  const isMalformedJson = error.type === 'entity.parse.failed';
  const isClientError = Boolean(error.statusCode && error.statusCode < 500)
    || isDuplicateKeyError
    || isValidationError
    || isCastError
    || isMalformedJson;
  const statusCode = error.statusCode
    || (isDuplicateKeyError ? 409 : 0)
    || (isValidationError || isCastError || isMalformedJson ? 400 : 500);
  const code = error.code && !Number.isInteger(error.code)
    ? error.code
    : isDuplicateKeyError
      ? 'DUPLICATE_RESOURCE'
      : isValidationError
        ? 'VALIDATION_ERROR'
        : isCastError
          ? 'INVALID_VALUE'
          : isMalformedJson
            ? 'INVALID_JSON'
            : 'INTERNAL_SERVER_ERROR';

  response.status(statusCode).json({
    success: false,
    error: {
      code,
      message: isDuplicateKeyError
        ? 'A resource with that value already exists'
        : isMalformedJson
          ? 'Request body contains invalid JSON'
          : isClientError ? error.message : 'Internal server error'
    }
  });
};
