# Nexus Gateway

A modern, feature-rich API Gateway with real-time monitoring, rate limiting, and comprehensive logging capabilities.

![Nexus Gateway Dashboard](https://via.placeholder.com/800x400?text=Nexus+Gateway+Dashboard)

## Features

- 🚦 **Advanced Rate Limiting**: Protect your services from abuse
- 📊 **Real-time Monitoring**: Live health status and request monitoring
- 📝 **Comprehensive Logging**: Both MongoDB and file-based logging
- 🔄 **Smart Proxy Routing**: Intelligent request routing to microservices
- 🛡️ **Health Monitoring**: Real-time service health checks
- 🎯 **Modern Dashboard**: Clean, responsive web interface

## Quick Start

### Using Docker (Recommended)

```bash
# Start all services
docker-compose up --build
```

### Manual Setup

1. Prerequisites:
   - Node.js 18+
   - MongoDB (optional, gateway works in degraded mode without it)

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment:
   ```bash
   cp .env.example .env
   ```

4. Start all services:
   ```bash
   npm run start:all
   ```

## Accessing the Dashboard

Open http://localhost:3000 to access the web interface:
- Monitor system health status
- Test services through the interface
- View real-time request logs
- Track rate limit usage

## Available Endpoints

- **Web Interface**: http://localhost:3000
- **Mock Service 1**: http://localhost:3001
- **Mock Service 2**: http://localhost:3002

### API Endpoints

- `GET /health` - System health status
- `GET /api/logs` - Recent request logs
- `GET /service1/*` - Route to Service 1
- `GET /service2/*` - Route to Service 2

## Configuration

Key environment variables:
- `PORT`: Gateway port (default: 3000)
- `MONGODB_URI`: MongoDB connection string
- `RATE_LIMIT_MAX`: Max requests per window
- `RATE_LIMIT_WINDOW_MS`: Rate limit window in ms
- `LOG_LEVEL`: Logging level

## Development

Running tests:
```bash
npm test
```

## License

MIT