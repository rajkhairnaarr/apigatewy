const RequestLog = require('../models/RequestLog');
const winston = require('winston');
const path = require('path');

// Create logs directory if it doesn't exist
const logDirectory = path.join(__dirname, '../../logs');
require('fs').mkdirSync(logDirectory, { recursive: true });

// Configure Winston logger
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    transports: [
        new winston.transports.File({ filename: path.join(logDirectory, 'error.log'), level: 'error' }),
        new winston.transports.File({ filename: path.join(logDirectory, 'combined.log') })
    ]
});

if (process.env.NODE_ENV !== 'production') {
    logger.add(new winston.transports.Console({
        format: winston.format.simple()
    }));
}

// Logging middleware
const loggingMiddleware = async (req, res, next) => {
    const start = Date.now();
    let error = null;

    // Capture response data
    const oldEnd = res.end;
    res.end = function (chunk) {
        res.end = oldEnd;
        res.end(chunk);
        
        const responseTime = Date.now() - start;
        
        // Create log entry
        const logEntry = {
            timestamp: new Date(),
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            responseTime,
            ip: req.ip,
            userAgent: req.get('user-agent'),
            service: req.path.split('/')[1],
            error: error ? {
                message: error.message,
                stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
            } : undefined
        };

        // Log to Winston
        logger[res.statusCode >= 400 ? 'error' : 'info'](logEntry.method + ' ' + logEntry.path, logEntry);

        // Store in MongoDB
        try {
            const requestLog = new RequestLog(logEntry);
            requestLog.save().catch(err => {
                logger.error('Error saving request log to MongoDB:', err);
            });
        } catch (err) {
            logger.error('Error creating request log:', err);
        }
    };

    // Error handling
    const errorHandler = (err) => {
        error = err;
        logger.error('Request error:', err);
    };
    res.on('error', errorHandler);

    next();
};

module.exports = loggingMiddleware;