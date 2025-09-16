const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function checkNodeVersion() {
    const requiredVersion = 18;
    const currentVersion = process.version.match(/^v(\d+)/)[1];
    
    if (currentVersion < requiredVersion) {
        console.error(`❌ Node.js version ${requiredVersion}+ is required. Current version: ${process.version}`);
        process.exit(1);
    }
    console.log(`✅ Node.js version: ${process.version}`);
}

function checkEnvFile() {
    const envPath = path.join(__dirname, '..', '.env');
    const envExamplePath = path.join(__dirname, '..', '.env.example');
    
    if (!fs.existsSync(envPath)) {
        if (fs.existsSync(envExamplePath)) {
            fs.copyFileSync(envExamplePath, envPath);
            console.log('ℹ️  Created .env file from .env.example');
        } else {
            console.error('❌ Neither .env nor .env.example found');
            process.exit(1);
        }
    }
    console.log('✅ Environment file exists');
}

function checkRequiredEnvVars() {
    const required = [
        'PORT',
        'MONGODB_URI',
        'SERVICE1_URL',
        'SERVICE2_URL'
    ];
    
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
        console.warn('⚠️  Missing environment variables:', missing.join(', '));
        console.log('ℹ️  Using default values where possible');
    } else {
        console.log('✅ All required environment variables are set');
    }
}

function checkDependencies() {
    try {
        // Check for MongoDB
        try {
            execSync('mongod --version', { stdio: 'ignore' });
            console.log('✅ MongoDB is installed');
        } catch (error) {
            console.warn('⚠️  MongoDB not found locally. Using fallback mode or Docker');
        }
        
        // Check npm packages
        const packageLock = path.join(__dirname, '..', 'package-lock.json');
        if (!fs.existsSync(packageLock)) {
            console.warn('⚠️  package-lock.json not found. Running npm install...');
            execSync('npm install', { stdio: 'inherit' });
        }
        
        // Check Docker if using containerized deployment
        try {
            execSync('docker --version', { stdio: 'ignore' });
            console.log('✅ Docker is installed');
        } catch (error) {
            console.warn('⚠️  Docker not found. Required for containerized deployment');
        }
    } catch (error) {
        console.error('❌ Error checking dependencies:', error.message);
        process.exit(1);
    }
}

function checkDiskSpace() {
    try {
        const free = parseInt(execSync('df -k . | tail -1 | awk \'{print $4}\'').toString());
        const requiredMB = 500;
        const freeMB = Math.floor(free / 1024);
        
        if (freeMB < requiredMB) {
            console.error(`❌ Insufficient disk space. Required: ${requiredMB}MB, Available: ${freeMB}MB`);
            process.exit(1);
        }
        console.log(`✅ Sufficient disk space available: ${freeMB}MB`);
    } catch (error) {
        console.warn('⚠️  Unable to check disk space');
    }
}

function checkPermissions() {
    const dirs = ['logs', 'public'];
    
    dirs.forEach(dir => {
        const dirPath = path.join(__dirname, '..', dir);
        if (!fs.existsSync(dirPath)) {
            try {
                fs.mkdirSync(dirPath, { recursive: true });
                console.log(`✅ Created directory: ${dir}`);
            } catch (error) {
                console.error(`❌ Unable to create directory: ${dir}`);
                process.exit(1);
            }
        }
        
        try {
            fs.accessSync(dirPath, fs.constants.R_OK | fs.constants.W_OK);
            console.log(`✅ Read/Write permissions OK for: ${dir}`);
        } catch (error) {
            console.error(`❌ Insufficient permissions for: ${dir}`);
            process.exit(1);
        }
    });
}

function main() {
    console.log('\n🚀 Nexus Gateway - Environment Check\n');
    
    checkNodeVersion();
    checkEnvFile();
    require('dotenv').config();
    checkRequiredEnvVars();
    checkDependencies();
    checkDiskSpace();
    checkPermissions();
    
    console.log('\n✨ Environment check completed successfully\n');
}

main();