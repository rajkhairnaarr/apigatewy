const rateLimit = require('express-rate-limit');
const { rateLimitConfig } = require('../config/rateLimit');

const limiter = rateLimit({
    windowMs: rateLimitConfig.windowMs, // time window in milliseconds
    max: rateLimitConfig.max, // limit each IP to a maximum number of requests
    message: 'Too many requests, please try again later.',
    keyGenerator: (req, res) => {
        return req.ip; // use IP address as the key
    },
});

module.exports = limiter;