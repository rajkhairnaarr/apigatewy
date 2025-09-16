// Cache DOM elements
const elements = {
    service: document.getElementById('service'),
    endpoint: document.getElementById('endpoint'),
    response: document.getElementById('response'),
    logsTable: document.getElementById('logsTable'),
    dbHealth: document.getElementById('dbHealth'),
    rateLimiterHealth: document.getElementById('rateLimiterHealth'),
    proxyHealth: document.getElementById('proxyHealth')
};

// Function to format response time with color indicator
function getResponseTimeElement(ms) {
    const className = ms < 100 ? 'fast' : ms < 500 ? 'medium' : 'slow';
    return `<span class="response-time ${className}">${ms}ms</span>`;
}

// Function to get method badge
function getMethodBadge(method) {
    return `<span class="badge method-${method.toLowerCase()}">${method}</span>`;
}

// Function to send request to selected service
async function sendRequest() {
    const button = document.querySelector('button[onclick="sendRequest()"]');
    const originalText = button.innerHTML;
    
    try {
        // Update button state
        button.disabled = true;
        button.innerHTML = `
            <span class="loading-spinner"></span>
            Sending Request...
        `;
        
        const response = await fetch(`http://localhost:3000/${elements.service.value}${elements.endpoint.value}`);
        const remainingRequests = response.headers.get('RateLimit-Remaining');
        const data = await response.json();
        
        let displayText = JSON.stringify(data, null, 2);
        
        if (remainingRequests) {
            displayText += '\n\nRate Limit Info:';
            displayText += `\nRemaining requests: ${remainingRequests}`;
            displayText += `\nLimit: ${response.headers.get('RateLimit-Limit')}`;
            displayText += `\nReset in: ${Math.ceil(response.headers.get('RateLimit-Reset') / 60)} minutes`;
        }
        
        elements.response.textContent = displayText;
        elements.response.classList.add('response-highlight');
        setTimeout(() => elements.response.classList.remove('response-highlight'), 1000);
        
        // Add request sent animation to the service card
        const serviceCard = button.closest('.card');
        serviceCard.classList.add('request-sent');
        setTimeout(() => serviceCard.classList.remove('request-sent'), 500);
        
        // Refresh logs after request
        refreshLogs();
    } catch (error) {
        elements.response.textContent = `Error: ${error.message}`;
        elements.response.classList.add('error');
        setTimeout(() => elements.response.classList.remove('error'), 1000);
    } finally {
        button.disabled = false;
        button.innerHTML = originalText;
    }
}

// Function to refresh logs with improved formatting
async function refreshLogs() {
    try {
        const response = await fetch('http://localhost:3000/api/logs');
        const logs = await response.json();
        
        elements.logsTable.innerHTML = logs.map(log => `
            <tr>
                <td>${new Date(log.timestamp).toLocaleString()}</td>
                <td>${getMethodBadge(log.method)}</td>
                <td><code>${log.path}</code></td>
                <td>${getStatusBadge(log.statusCode)}</td>
                <td>${getResponseTimeElement(log.responseTime)}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error fetching logs:', error);
    }
}

// Function to check system health with improved animations
async function checkHealth() {
    try {
        const response = await fetch('http://localhost:3000/health');
        const health = await response.json();
        
        updateHealthStatus('dbHealth', health.services.database.status);
        updateHealthStatus('rateLimiterHealth', health.services.rateLimit.status);
        updateHealthStatus('proxyHealth', health.services.proxy.status);
        
        // Update overall health indicator
        const indicators = document.querySelectorAll('.health-indicator');
        indicators.forEach(indicator => {
            const status = indicator.querySelector('.badge').getAttribute('data-status');
            indicator.className = `health-indicator ${status}`;
            if (status === 'healthy') {
                indicator.classList.add('active');
            } else {
                indicator.classList.remove('active');
            }
        });
    } catch (error) {
        console.error('Error checking health:', error);
        ['dbHealth', 'rateLimiterHealth', 'proxyHealth'].forEach(id => 
            updateHealthStatus(id, 'error')
        );
    }
}

// Function to update health indicator badges with animation
function updateHealthStatus(id, status) {
    const element = document.getElementById(id);
    const currentStatus = element.getAttribute('data-status');
    
    if (currentStatus !== status) {
        element.className = `badge ${getHealthClass(status)} status-changed`;
        element.textContent = status.charAt(0).toUpperCase() + status.slice(1);
        element.setAttribute('data-status', status);
        
        // Trigger animation
        element.addEventListener('animationend', () => {
            element.classList.remove('status-changed');
        }, { once: true });
    }
}

// Function to get appropriate badge class for health status
function getHealthClass(status) {
    switch (status) {
        case 'healthy':
            return 'bg-success';
        case 'degraded':
            return 'bg-warning';
        case 'error':
            return 'bg-danger';
        default:
            return 'bg-secondary';
    }
}

// Function to get appropriate badge for HTTP status
function getStatusBadge(status) {
    if (!status) return '<span class="badge bg-secondary">-</span>';
    
    let badgeClass = 'bg-success';
    if (status >= 400) badgeClass = 'bg-danger';
    else if (status >= 300) badgeClass = 'bg-warning';
    
    return `<span class="badge ${badgeClass}">${status}</span>`;
}

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
    checkHealth();
    refreshLogs();
    
    // Add loading animation to response area
    elements.response.textContent = 'Ready to send requests...';
});

// Check health every 30 seconds
setInterval(checkHealth, 30000);

// Auto-refresh logs every 5 seconds
setInterval(refreshLogs, 5000);