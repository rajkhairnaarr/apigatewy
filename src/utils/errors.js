class GatewayError extends Error {
    constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Error.captureStackTrace(this, this.constructor);
    }

    static badRequest(message, code = 'BAD_REQUEST', details = null) {
        return new GatewayError(message, 400, code, details);
    }

    static unauthorized(message = 'Unauthorized', code = 'UNAUTHORIZED') {
        return new GatewayError(message, 401, code);
    }

    static forbidden(message = 'Forbidden', code = 'FORBIDDEN') {
        return new GatewayError(message, 403, code);
    }

    static notFound(message = 'Resource not found', code = 'NOT_FOUND') {
        return new GatewayError(message, 404, code);
    }

    static tooManyRequests(message = 'Rate limit exceeded', retryAfter) {
        return new GatewayError(message, 429, 'RATE_LIMIT_EXCEEDED', { retryAfter });
    }

    static serviceUnavailable(service, message = 'Service unavailable') {
        return new GatewayError(message, 503, 'SERVICE_UNAVAILABLE', { service });
    }

    toJSON() {
        return {
            error: {
                message: this.message,
                code: this.code,
                ...(this.details && { details: this.details }),
                ...(process.env.NODE_ENV === 'development' && { stack: this.stack })
            }
        };
    }
}

module.exports = GatewayError;