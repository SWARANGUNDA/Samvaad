const logger = require('../utils/logger');

class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
}

class ValidationError extends AppError {
    constructor(message) {
        super(message, 400);
    }
}

class AuthenticationError extends AppError {
    constructor(message = 'Authentication failed') {
        super(message, 401);
    }
}

class AuthorizationError extends AppError {
    constructor(message = 'You do not have permission to perform this action') {
        super(message, 403);
    }
}

class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404);
    }
}

const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

const errorHandler = (err, req, res, _next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';

    if (err.name === 'SequelizeValidationError') {
        statusCode = 400;
        message = Array.isArray(err.errors) && err.errors.length > 0
            ? err.errors.map(e => e.message).join(', ')
            : 'Validation error';
    } else if (err.name === 'SequelizeUniqueConstraintError') {
        statusCode = 409;
        const field = Array.isArray(err.errors) && err.errors[0]?.path ? err.errors[0].path : 'Value';
        message = `${field} already exists`;
    } else if (err.name === 'SequelizeDatabaseError') {
        statusCode = 400;
        message = 'Invalid database request';
    } else if (err.name === 'MulterError') {
        statusCode = 400;
        message = err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded file exceeds the maximum allowed size'
            : err.message;
    } else if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Invalid token';
    } else if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token expired';
    }

    if (statusCode >= 500) {
        logger.error({
            message: err.message,
            stack: err.stack,
            url: req.originalUrl,
            method: req.method
        });
        if (process.env.NODE_ENV === 'production') {
            message = 'Internal Server Error';
        }
    }

    res.status(statusCode).json({
        success: false,
        error: message,
        message
    });
};

const notFound = (req, _res, next) => {
    next(new NotFoundError(`Route ${req.originalUrl} not found`));
};

module.exports = {
    AppError,
    ValidationError,
    AuthenticationError,
    AuthorizationError,
    NotFoundError,
    asyncHandler,
    errorHandler,
    notFound
};
