const path = require('path');

class Config {
    constructor() {
        this.env = process.env.NODE_ENV || 'development';
        this.isDev = this.env === 'development';
        this.isTest = this.env === 'test';
        this.isProd = this.env === 'production';
        
        // Server configuration
        this.server = {
            port: parseInt(process.env.PORT || '3000'),
            host: process.env.HOST || 'localhost',
            trustProxy: process.env.TRUST_PROXY === '1'
        };
        
        // MongoDB configuration
        this.mongodb = {
            uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/nexus_gateway',
            options: {
                maxPoolSize: parseInt(process.env.MONGODB_MAX_POOL_SIZE || '50'),
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
                retryWrites: true
            }
        };
        
        // Rate limiting configuration
        this.rateLimit = {
            windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
            max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
            serviceSpecific: {
                service1: {
                    windowMs: 15 * 60 * 1000,
                    max: 200
                },
                service2: {
                    windowMs: 5 * 60 * 1000,
                    max: 50
                }
            }
        };
        
        // Logging configuration
        this.logging = {
            level: process.env.LOG_LEVEL || 'info',
            format: process.env.LOG_FORMAT || 'combined',
            dir: path.join(__dirname, '../../logs'),
            maxFiles: process.env.LOG_MAX_FILES || '7d',
            maxSize: process.env.LOG_MAX_SIZE || '10m'
        };
        
        // Services configuration
        this.services = {
            service1: {
                url: process.env.SERVICE1_URL || 'http://localhost:3001',
                timeout: parseInt(process.env.SERVICE1_TIMEOUT || '5000')
            },
            service2: {
                url: process.env.SERVICE2_URL || 'http://localhost:3002',
                timeout: parseInt(process.env.SERVICE2_TIMEOUT || '5000')
            }
        };
        
        // Security configuration
        this.security = {
            cors: {
                origin: process.env.CORS_ORIGIN || '*',
                methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
                allowedHeaders: ['Content-Type', 'Authorization']
            },
            helmet: {
                contentSecurityPolicy: {
                    directives: {
                        defaultSrc: ["'self'"],
                        scriptSrc: ["'self'", "'unsafe-inline'"],
                        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
                        imgSrc: ["'self'", 'data:', 'https:'],
                        connectSrc: ["'self'"]
                    }
                }
            }
        };
    }

    // Helper method to validate configuration
    validate() {
        const errors = [];
        
        // Validate server config
        if (this.server.port < 0 || this.server.port > 65535) {
            errors.push('Invalid port number');
        }
        
        // Validate MongoDB URI
        if (!this.mongodb.uri.startsWith('mongodb://') && !this.mongodb.uri.startsWith('mongodb+srv://')) {
            errors.push('Invalid MongoDB URI format');
        }
        
        // Validate rate limit settings
        if (this.rateLimit.windowMs < 0 || this.rateLimit.max < 0) {
            errors.push('Invalid rate limit settings');
        }
        
        // Validate service URLs
        for (const [name, service] of Object.entries(this.services)) {
            try {
                new URL(service.url);
            } catch (error) {
                errors.push(`Invalid URL for ${name}: ${service.url}`);
            }
        }
        
        if (errors.length > 0) {
            throw new Error('Configuration validation failed:\n' + errors.join('\n'));
        }
        
        return true;
    }

    // Helper method to get environment-specific value
    get(key, defaultValue = null) {
        return process.env[`${key}_${this.env.toUpperCase()}`] || 
               process.env[key] || 
               defaultValue;
    }
}

module.exports = new Config();