const mongoose = require('mongoose');
require('dotenv').config();

let isConnected = false;

const connectDB = async () => {
    if (isConnected) return;

    try {
        await mongoose.connect('mongodb+srv://rajkhairnar6969_db_user:eNas07xSYnp2yRlG@cluster0.0n55gvu.mongodb.net/', {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            maxPoolSize: 50,
            maxConnecting: 10,
            retryWrites: true
        });

        // Create indexes for better performance
        const RequestLog = mongoose.model('RequestLog');
        await RequestLog.collection.createIndex({ timestamp: -1 });
        await RequestLog.collection.createIndex({ path: 1 });
        await RequestLog.collection.createIndex({ method: 1 });

        isConnected = true;
        console.log('MongoDB Atlas connected successfully');

        // Handle connection events
        mongoose.connection.on('error', (err) => {
            console.error('MongoDB error:', err);
            isConnected = false;
        });

        mongoose.connection.on('disconnected', () => {
            console.warn('MongoDB disconnected. Attempting to reconnect...');
            isConnected = false;
            // Attempt to reconnect
            setTimeout(connectDB, 5000);
        });

        // Graceful shutdown
        process.on('SIGINT', async () => {
            try {
                await mongoose.connection.close();
                console.log('MongoDB connection closed through app termination');
                process.exit(0);
            } catch (err) {
                console.error('Error during MongoDB shutdown:', err);
                process.exit(1);
            }
        });

    } catch (error) {
        console.error('MongoDB connection error:', error);
        isConnected = false;
        // Retry connection after delay
        setTimeout(connectDB, 5000);
    }
};

// Add health check function
const checkDBHealth = async () => {
    try {
        if (!mongoose.connection.readyState) {
            return { status: 'error', message: 'Database not connected' };
        }
        await mongoose.connection.db.admin().ping();
        return { 
            status: 'healthy', 
            message: 'Database connection is healthy',
            details: {
                host: mongoose.connection.host,
                database: mongoose.connection.name,
                port: mongoose.connection.port
            }
        };
    } catch (error) {
        return { status: 'error', message: error.message };
    }
};

module.exports = { connectDB, checkDBHealth };