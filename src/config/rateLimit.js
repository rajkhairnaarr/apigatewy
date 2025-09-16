const rateLimit = require('express-rate-limit');

// Default rate limit configuration
const defaultLimiter = rateLimit({
    windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000, // 15 minutes
    max: process.env.RATE_LIMIT_MAX || 100,
    message: {
        status: 'error',
        message: 'Too many requests from this IP, please try again later.',
        retryAfter: 'See RFC 6585'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        res.status(429).json({
            status: 'error',
            message: 'Too many requests from this IP, please try again later.',
            retryAfter: Math.ceil(req.rateLimit.resetTime / 1000 - Date.now() / 1000)
        });
    }
});

// Service-specific rate limits
const serviceLimiters = {
    service1: rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 200, // Higher limit for service1
        keyGenerator: (req) => req.ip + ':service1'
    }),
    service2: rateLimit({
        windowMs: 5 * 60 * 1000, // 5 minutes
        max: 50, // Stricter limit for service2
        keyGenerator: (req) => req.ip + ':service2'
    })
};

// Helper to get appropriate limiter based on request path
const getLimiter = (req) => {
    const service = req.path.split('/')[1];
    return serviceLimiters[service] || defaultLimiter;
};

module.exports = {
    defaultLimiter,
    serviceLimiters,
    getLimiter
};