const express = require('express');
const app = express();

app.use(express.json());
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    next();
});

app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        service: 'Nexus Mock Service 1',
        timestamp: new Date(),
        version: '1.0.0'
    });
});

app.get('/test', (req, res) => {
    res.json({
        message: 'Hello from Nexus Mock Service 1!',
        timestamp: new Date(),
        details: {
            name: 'Service 1',
            description: 'A mock service for testing Nexus Gateway',
            endpoints: ['/test', '/health']
        }
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        error: 'Internal Server Error',
        message: err.message
    });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`🚀 Nexus Mock Service 1 running on port ${PORT}`);
});