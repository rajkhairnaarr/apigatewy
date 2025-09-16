const mongoose = require('mongoose');

const requestLogSchema = new mongoose.Schema({
    timestamp: {
        type: Date,
        default: Date.now,
        required: true
    },
    method: {
        type: String,
        required: true,
        enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
    },
    path: {
        type: String,
        required: true
    },
    statusCode: {
        type: Number,
        required: true
    },
    responseTime: {
        type: Number,
        required: true
    },
    ip: {
        type: String,
        required: true
    },
    userAgent: String,
    service: String,
    error: {
        message: String,
        stack: String
    }
}, {
    timestamps: true
});

// Index for query optimization
requestLogSchema.index({ timestamp: -1 });
requestLogSchema.index({ path: 1, method: 1 });
requestLogSchema.index({ statusCode: 1 });

module.exports = mongoose.model('RequestLog', requestLogSchema);