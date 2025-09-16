const GatewayError = require('../utils/errors');
const logger = require('../utils/logger');
const config = require('../config/config');

function errorHandler(err, req, res, next) {
    // Already handled errors (our custom errors)
    if (err instanceof GatewayError) {
        logger.error(`${err.name}: ${err.message}`, {
            code: err.code,
            details: err.details,
            path: req.path,
            method: req.method
        });
        
        return res.status(err.statusCode).json(err.toJSON());
    }

    // Rate limit errors
    if (err.code === 'RATE_LIMIT_EXCEEDED') {
        const error = GatewayError.tooManyRequests(
            'Too many requests from this IP',
            Math.ceil(err.resetTime / 1000 - Date.now() / 1000)
        );
        return res.status(429).json(error.toJSON());
    }

    // MongoDB errors
    if (err.name === 'MongoError' || err.name === 'MongoServerError') {
        logger.error('Database error:', err);
        const error = new GatewayError(
            'Database error occurred',
            500,
            'DATABASE_ERROR',
            config.isDev ? err.message : undefined
        );
        return res.status(500).json(error.toJSON());
    }

    // Proxy errors
    if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
        const serviceName = req.path.split('/')[1];
        const error = GatewayError.serviceUnavailable(
            serviceName,
            `Service ${serviceName} is currently unavailable`
        );
        return res.status(503).json(error.toJSON());
    }

    // Default error handling
    logger.error('Unhandled error:', err);
    const error = new GatewayError(
        'An unexpected error occurred',
        500,
        'INTERNAL_ERROR',
        config.isDev ? err.message : undefined
    );
    res.status(500).json(error.toJSON());
}

// Handle 404 errors
function notFoundHandler(req, res) {
    const error = GatewayError.notFound(
        `Cannot ${req.method} ${req.path}`,
        'ROUTE_NOT_FOUND'
    );
    res.status(404).json(error.toJSON());
}

// Handle validation errors
function validationErrorHandler(err, req, res, next) {
    if (err.name === 'ValidationError') {
        const error = GatewayError.badRequest(
            'Validation failed',
            'VALIDATION_ERROR',
            err.errors
        );
        return res.status(400).json(error.toJSON());
    }
    next(err);
}

module.exports = {
    errorHandler,
    notFoundHandler,
    validationErrorHandler
};