const supertest = require('supertest');
const app = require('../src/app');

const request = supertest(app);

// Helper to make HTTP requests
const makeRequest = async (method, url, data = null, headers = {}) => {
  const req = request[method.toLowerCase()](url).set(headers);
  if (data) {
    req.send(data);
  }
  return req;
};

// Helper to generate mock request logs
const generateMockLogs = (count = 5) => {
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(),
    method: ['GET', 'POST', 'PUT', 'DELETE'][i % 4],
    path: `/service${i % 2 + 1}/test`,
    ip: '127.0.0.1',
    service: `service${i % 2 + 1}`,
    responseTime: Math.floor(Math.random() * 500),
    statusCode: [200, 201, 400, 500][i % 4]
  }));
};

// Helper to wait for a specified time
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Helper to check if MongoDB is connected
const isMongoConnected = () => {
  const state = require('mongoose').connection.readyState;
  return state === 1; // 1 = connected
};

module.exports = {
  request,
  makeRequest,
  generateMockLogs,
  wait,
  isMongoConnected
};