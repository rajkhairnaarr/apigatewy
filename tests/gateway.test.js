const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { generateMockLogs, wait, isMongoConnected } = require('./utils');

describe('Nexus Gateway Tests', () => {
    beforeAll(async () => {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nexus_gateway_test');
    });

    afterAll(async () => {
        await mongoose.connection.close();
    });

    describe('Health Check', () => {
        it('should return system health status', async () => {
            const response = await request(app).get('/health');
            expect(response.status).toBe(isMongoConnected() ? 200 : 500);
            expect(response.body).toHaveProperty('status');
            expect(response.body).toHaveProperty('timestamp');
            expect(response.body).toHaveProperty('services');
        });

        it('should indicate degraded status when MongoDB is down', async () => {
            // Temporarily close MongoDB connection
            await mongoose.connection.close();
            
            const response = await request(app).get('/health');
            expect(response.status).toBe(500);
            expect(response.body.status).toBe('degraded');
            expect(response.body.services.database.status).toBe('error');
            
            // Reconnect for other tests
            await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nexus_gateway_test');
        });
    });

    describe('Rate Limiting', () => {
        it('should allow requests within rate limit', async () => {
            const response = await request(app).get('/service1/test');
            expect(response.status).not.toBe(429);
            expect(response.headers).toHaveProperty('ratelimit-remaining');
        });

        it('should block requests exceeding rate limit', async () => {
            const requests = Array(101).fill().map(() => 
                request(app).get('/service2/test')
            );
            
            const responses = await Promise.all(requests);
            const blockedRequests = responses.filter(r => r.status === 429);
            expect(blockedRequests.length).toBeGreaterThan(0);
            
            // Verify error response format
            const blockedResponse = blockedRequests[0];
            expect(blockedResponse.body).toHaveProperty('message');
            expect(blockedResponse.body).toHaveProperty('retryAfter');
        });

        it('should have different limits for different services', async () => {
            // Service 1 has higher limit (200)
            const service1Requests = Array(150).fill().map(() => 
                request(app).get('/service1/test')
            );
            
            // Service 2 has lower limit (50)
            const service2Requests = Array(60).fill().map(() => 
                request(app).get('/service2/test')
            );
            
            const [service1Responses, service2Responses] = await Promise.all([
                Promise.all(service1Requests),
                Promise.all(service2Requests)
            ]);
            
            const service1Blocked = service1Responses.filter(r => r.status === 429);
            const service2Blocked = service2Responses.filter(r => r.status === 429);
            
            expect(service1Blocked.length).toBe(0); // Should not be blocked
            expect(service2Blocked.length).toBeGreaterThan(0); // Should be blocked
        });
    });

    describe('Logging', () => {
        beforeEach(async () => {
            const RequestLog = mongoose.model('RequestLog');
            await RequestLog.deleteMany({});
        });

        it('should log requests to MongoDB when available', async () => {
            const testPath = '/service1/test-logging';
            await request(app).get(testPath);
            
            if (isMongoConnected()) {
                const RequestLog = mongoose.model('RequestLog');
                const log = await RequestLog.findOne({ path: testPath });
                expect(log).toBeTruthy();
                expect(log.method).toBe('GET');
                expect(log.path).toBe(testPath);
            }
        });

        it('should return empty logs array when MongoDB is unavailable', async () => {
            // Temporarily close MongoDB connection
            await mongoose.connection.close();
            
            const response = await request(app).get('/api/logs');
            expect(response.status).toBe(200);
            expect(response.body).toEqual([]);
            
            // Reconnect for other tests
            await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nexus_gateway_test');
        });

        it('should retrieve latest logs in correct order', async () => {
            const RequestLog = mongoose.model('RequestLog');
            const mockLogs = generateMockLogs(5);
            await RequestLog.insertMany(mockLogs);
            
            const response = await request(app).get('/api/logs');
            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(5);
            expect(new Date(response.body[0].timestamp).getTime())
                .toBeGreaterThan(new Date(response.body[4].timestamp).getTime());
        });
    });

    describe('Proxy Service', () => {
        it('should route requests to correct service', async () => {
            const service1Response = await request(app).get('/service1/test');
            expect(service1Response.status).toBe(200);
            expect(service1Response.body).toHaveProperty('message');
            expect(service1Response.body.message).toContain('Service 1');
            
            const service2Response = await request(app).get('/service2/test');
            expect(service2Response.status).toBe(200);
            expect(service2Response.body).toHaveProperty('message');
            expect(service2Response.body.message).toContain('Service 2');
        });

        it('should handle service timeouts', async () => {
            // Simulate a timeout by trying to access a non-existent port
            process.env.SERVICE1_URL = 'http://localhost:9999';
            
            const response = await request(app).get('/service1/test');
            expect(response.status).toBe(502);
            expect(response.body).toHaveProperty('error', 'Bad Gateway');
            
            // Reset URL for other tests
            process.env.SERVICE1_URL = 'http://localhost:3001';
        });

        it('should handle invalid routes', async () => {
            const response = await request(app).get('/invalid-service/test');
            expect(response.status).toBe(404);
            expect(response.body).toHaveProperty('error', 'Not Found');
            expect(response.body).toHaveProperty('code', 'SERVICE_NOT_FOUND');
        });

        it('should forward service errors correctly', async () => {
            // Try to access an undefined endpoint
            const response = await request(app).get('/service1/undefined-endpoint');
            expect(response.status).toBe(404);
        });
    });

    describe('Security Headers', () => {
        it('should set security headers', async () => {
            const response = await request(app).get('/');
            expect(response.headers).toHaveProperty('x-frame-options');
            expect(response.headers).toHaveProperty('x-content-type-options');
            expect(response.headers).toHaveProperty('x-xss-protection');
        });

        it('should have CORS headers', async () => {
            const response = await request(app)
                .get('/health')
                .set('Origin', 'http://example.com');
            
            expect(response.headers).toHaveProperty('access-control-allow-origin');
        });
    });
});