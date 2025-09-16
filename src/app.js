const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { connectDB, checkDBHealth } = require('./config/database');
const { getLimiter } = require('./config/rateLimit');
const loggingMiddleware = require('./middleware/logger');
const proxyService = require('./services/proxyService');
const path = require('path');

// Initialize express app
const app = express();

// Security headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'"]
        }
    }
}));

// Enable CORS with configuration
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Trust proxy if behind one
if (process.env.TRUST_PROXY) {
    app.set('trust proxy', 1);
}

// Connect to MongoDB
connectDB().catch(console.error);

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '../public')));

// Health check endpoint
app.get('/health', async (req, res) => {
    const dbHealth = await checkDBHealth();
    const health = {
        status: 'up',
        timestamp: new Date(),
        version: process.env.npm_package_version,
        services: {
            database: dbHealth,
            rateLimit: { status: 'healthy' },
            proxy: { status: 'healthy' }
        }
    };
    
    if (dbHealth.status === 'error') {
        health.status = 'degraded';
        res.status(500);
    }
    
    res.json(health);
});

// Apply dynamic rate limiting based on service
app.use((req, res, next) => {
    getLimiter(req)(req, res, next);
});

// Apply logging middleware
app.use(loggingMiddleware);

// Parse JSON bodies
app.use(express.json());

// API endpoint to get recent logs
app.get('/api/logs', async (req, res) => {
    if (mongoose.connection.readyState !== 1) {
        return res.json([]);
    }

    try {
        const RequestLog = mongoose.model('RequestLog');
        const logs = await RequestLog.find()
            .sort({ timestamp: -1 })
            .limit(10)
            .lean();
        res.json(logs);
    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ 
            error: 'Error fetching logs',
            details: process.env.NODE_ENV === 'development' ? error.message : undefined 
        });
    }
});

// Clear old logs periodically (keep last 7 days)
setInterval(async () => {
    try {
        const RequestLog = mongoose.model('RequestLog');
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        await RequestLog.deleteMany({ timestamp: { $lt: sevenDaysAgo } });
    } catch (error) {
        console.error('Error clearing old logs:', error);
    }
}, 24 * 60 * 60 * 1000); // Run once per day

// Apply proxy routes for services
app.use('/', proxyService);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    shutdown();
});

process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
    shutdown();
});

const shutdown = async () => {
    console.log('Initiating graceful shutdown...');
    try {
        await mongoose.connection.close();
        console.log('MongoDB connection closed.');
        process.exit(1);
    } catch (error) {
        console.error('Error during shutdown:', error);
        process.exit(1);
    }
};

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Nexus Gateway running on port ${PORT}`);
});