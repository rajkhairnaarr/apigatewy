const winston = require('winston');
const path = require('path');
const config = require('../config/config');

// Custom log format
const customFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
    winston.format.errors({ stack: true }),
    winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp', 'stack'] }),
    winston.format.colorize(),
    winston.format.printf(({ level, message, timestamp, metadata, stack }) => {
        let log = `${timestamp} [${level}]: ${message}`;
        
        // Add metadata if present
        if (Object.keys(metadata).length > 0) {
            log += ` ${JSON.stringify(metadata)}`;
        }
        
        // Add stack trace for errors in development
        if (stack && config.isDev) {
            log += `\n${stack}`;
        }
        
        return log;
    })
);

// Create logger instance
const logger = winston.createLogger({
    level: config.logging.level,
    format: customFormat,
    transports: [
        // Console transport
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                customFormat
            )
        }),
        
        // File transport for all logs
        new winston.transports.File({
            filename: path.join(config.logging.dir, 'combined.log'),
            maxsize: config.logging.maxSize,
            maxFiles: config.logging.maxFiles,
            tailable: true,
            zippedArchive: true
        }),
        
        // File transport for error logs
        new winston.transports.File({
            filename: path.join(config.logging.dir, 'error.log'),
            level: 'error',
            maxsize: config.logging.maxSize,
            maxFiles: config.logging.maxFiles,
            tailable: true,
            zippedArchive: true
        })
    ],
    // Prevent logger from exiting on error
    exitOnError: false
});

// Add request context to logs if available
logger.requestContext = function(req) {
    return {
        requestId: req.id,
        method: req.method,
        path: req.path,
        ip: req.ip,
        userAgent: req.get('user-agent')
    };
};

// Helper method for HTTP request logging
logger.logRequest = function(req, res, responseTime) {
    const context = this.requestContext(req);
    const level = res.statusCode >= 400 ? 'error' : 'info';
    
    this[level](`${req.method} ${req.path} ${res.statusCode} ${responseTime}ms`, {
        ...context,
        statusCode: res.statusCode,
        responseTime,
        contentLength: res.get('content-length'),
        service: req.path.split('/')[1]
    });
};

// Helper method for rate limit logging
logger.logRateLimit = function(req, limit, remaining) {
    const context = this.requestContext(req);
    
    this.warn('Rate limit reached', {
        ...context,
        limit,
        remaining,
        service: req.path.split('/')[1]
    });
};

// Helper method for service health checks
logger.logHealthCheck = function(service, status, details) {
    const level = status === 'healthy' ? 'info' : 'warn';
    
    this[level](`Health check: ${service}`, {
        service,
        status,
        details
    });
};

// Development mode: Log full error stack traces
if (config.isDev) {
    logger.exceptions.handle(
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.prettyPrint()
            )
        })
    );
}

// Production mode: Handle uncaught exceptions and unhandled rejections
if (config.isProd) {
    logger.exceptions.handle(
        new winston.transports.File({
            filename: path.join(config.logging.dir, 'exceptions.log'),
            maxsize: config.logging.maxSize,
            maxFiles: config.logging.maxFiles
        })
    );
    
    process.on('unhandledRejection', (error) => {
        logger.error('Unhandled Rejection:', error);
    });
}

module.exports = logger;