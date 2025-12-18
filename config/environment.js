// Load environment variables
require('dotenv').config();

// Required environment variables
const requiredEnvVars = [
    'SESSION_SECRET',
    'ADMIN_PASSWORD'
];

// Optional environment variables with defaults
const optionalEnvVars = {
    NODE_ENV: 'development',
    PORT: 3000,
    DATABASE_PATH: './multi_state_loans.db'
};

/**
 * Validate that all required environment variables are set
 * @throws {Error} If any required variables are missing
 */
function validateEnvironment() {
    const missing = requiredEnvVars.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
        console.error('\n⚠️  Missing required environment variables:');
        missing.forEach(key => {
            console.error(`   - ${key}`);
        });
        console.error('\nPlease create a .env file with these variables.');
        console.error('See .env.example for a template.\n');
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    
    console.log('✅ Environment variables validated successfully');
}

/**
 * Get environment configuration
 * @returns {Object} Environment configuration object
 */
function getConfig() {
    return {
        // Required variables
        sessionSecret: process.env.SESSION_SECRET,
        adminPassword: process.env.ADMIN_PASSWORD,
        
        // Optional variables with defaults
        nodeEnv: process.env.NODE_ENV || optionalEnvVars.NODE_ENV,
        port: parseInt(process.env.PORT) || optionalEnvVars.PORT,
        databasePath: process.env.DATABASE_PATH || optionalEnvVars.DATABASE_PATH,
        
        // Computed values
        isProduction: (process.env.NODE_ENV || optionalEnvVars.NODE_ENV) === 'production',
        isDevelopment: (process.env.NODE_ENV || optionalEnvVars.NODE_ENV) === 'development'
    };
}

module.exports = {
    validateEnvironment,
    getConfig,
    config: getConfig() // Pre-computed config object
};