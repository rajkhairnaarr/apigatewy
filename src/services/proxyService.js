const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const router = express.Router();

// Service configuration with health check paths and retry options
const services = {
    service1: {
        url: process.env.SERVICE1_URL || 'http://localhost:3001',
        healthCheck: '/health',
        pathRewrite: {'^/service1': ''},
        timeout: 5000,
        retries: 3,
        retryDelay: 1000
    },
    service2: {
        url: process.env.SERVICE2_URL || 'http://localhost:3002',
        healthCheck: '/health',
        pathRewrite: {'^/service2': ''},
        timeout: 5000,
        retries: 3,
        retryDelay: 1000
    }
};

// Health check cache to prevent overwhelming services
const healthCache = new Map();
const HEALTH_CACHE_TTL = 30000; // 30 seconds

// Check service health with caching
async function checkServiceHealth(name, config) {
    const now = Date.now();
    const cached = healthCache.get(name);
    
    if (cached && now - cached.timestamp < HEALTH_CACHE_TTL) {
        return cached.status;
    }
    
    try {
        const response = await fetch(`${config.url}${config.healthCheck}`);
        const status = response.ok ? 'healthy' : 'degraded';
        healthCache.set(name, { status, timestamp: now });
        return status;
    } catch (error) {
        healthCache.set(name, { status: 'error', timestamp: now });
        return 'error';
    }
}

// Retry mechanism for failed requests
async function retryRequest(proxyReq, req, res, target, retries, delay) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(target + req.url);
            if (response.ok) {
                return response;
            }
        } catch (error) {
            console.warn(`Retry ${i + 1}/${retries} failed for ${req.url}`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    throw new Error(`Failed after ${retries} retries`);
}

// Create proxy middleware for each service
Object.entries(services).forEach(([name, config]) => {
    router.use(`/${name}`, createProxyMiddleware({
        target: config.url,
        changeOrigin: true,
        pathRewrite: config.pathRewrite,
        proxyTimeout: config.timeout,
        onProxyReq: (proxyReq, req, res) => {
            proxyReq.setHeader('x-forwarded-by', 'nexus-gateway');
            proxyReq.setHeader('x-service-name', name);
        },
        onProxyRes: (proxyRes, req, res) => {
            proxyRes.headers['x-served-by'] = 'nexus-gateway';
            proxyRes.headers['x-service-name'] = name;
        },
        onError: async (err, req, res) => {
            console.error(`Proxy error for ${name}:`, err.message);
            
            try {
                // Attempt retry for GET requests
                if (req.method === 'GET') {
                    const response = await retryRequest(
                        req, 
                        req, 
                        res, 
                        config.url, 
                        config.retries, 
                        config.retryDelay
                    );
                    
                    // Forward the successful retry response
                    res.status(response.status);
                    response.headers.forEach((value, key) => {
                        res.setHeader(key, value);
                    });
                    res.send(await response.text());
                    return;
                }
                
                // If retries failed or non-GET request
                res.status(502).json({
                    error: 'Bad Gateway',
                    message: `Service ${name} is not responding`,
                    code: 'SERVICE_UNAVAILABLE'
                });
            } catch (retryError) {
                res.status(502).json({
                    error: 'Bad Gateway',
                    message: `Service ${name} is not responding after retries`,
                    code: 'SERVICE_UNAVAILABLE'
                });
            }
        }
    }));
});

// Handle 404 for unknown services
router.use('*', (req, res) => {
    res.status(404).json({ 
        error: 'Not Found',
        message: 'Service not found',
        code: 'SERVICE_NOT_FOUND'
    });
});

module.exports = router;