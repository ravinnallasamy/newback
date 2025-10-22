require('dotenv').config();

const config = {
  // Server Configuration
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Database Configuration
  mongodb: {
    uri: process.env.MONGODB_URI 
  },
  
  // JWT Configuration - SIMPLIFIED
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secure-jwt-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRE || '7d'
  },
  
  // URL Configuration
  urls: {
    frontend: process.env.FRONTEND_URL || 'http://localhost:3000',
    userFrontend: process.env.USER_FRONTEND_URL || 'http://localhost:3001',
    providerFrontend: process.env.PROVIDER_FRONTEND_URL || 'http://localhost:3001',
    backend: process.env.BACKEND_URL || 'http://localhost:5000',
    frontendUrls: process.env.FRONTEND_URLS ?
      process.env.FRONTEND_URLS.split(',').map(url => url.trim()) :
      [
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3002',
        process.env.USER_FRONTEND_URL,
        process.env.PROVIDER_FRONTEND_URL
      ].filter(Boolean),
    frontendPorts: process.env.FRONTEND_PORTS ?
      process.env.FRONTEND_PORTS.split(',').map(port => port.trim()) :
      ['3000', '3001', '3002']
  },
  
  // API Configuration
  api: {
    version: process.env.API_VERSION || 'v1'
  },

  // Security Configuration
  security: {
    password: {
      minLength: 6
    },
    rateLimiting: {
      enabled: true
    },
    cors: {
      enabled: true,
      credentials: true
    }
  },
  
  // Validation - SIMPLIFIED
  validate() {
    const required = [
      'JWT_SECRET'
    ];
    
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    // Validate JWT secrets in production
    if (this.nodeEnv === 'production') {
      const weakSecrets = [];
      if (this.jwt.secret.includes('abcd') || this.jwt.secret.length < 32) {
        weakSecrets.push('JWT_SECRET');
      }
      
      if (weakSecrets.length > 0) {
        throw new Error(`Weak JWT secrets detected in production: ${weakSecrets.join(', ')}. Use strong, random secrets.`);
      }
    }
    
    console.log('✅ Configuration validated successfully');
    console.log('✅ Authentication system ready');
    return true;
  },
  
  // Display current configuration - SIMPLIFIED
  display() {
    console.log('\n📋 ===== APPLICATION CONFIGURATION =====');
    console.log(`   🌐 Environment: ${this.nodeEnv}`);
    console.log(`   🚀 Port: ${this.port}`);
    console.log(`   📊 Database: ${this.mongodb.uri.replace(/\/\/.*@/, '//***:***@')}`);
    console.log(`   🔑 JWT Expires: ${this.jwt.expiresIn}`);
    console.log(`   🔗 Primary Frontend URL: ${this.urls.frontend}`);
    console.log(`   🔗 Backend URL: ${this.urls.backend}`);
    
    // Security status
    console.log('\n🔒 ===== SECURITY STATUS =====');
    const jwtSecretsSecure = !(
      this.jwt.secret === 'abcd'
    );
    console.log(`   JWT Secrets: ${jwtSecretsSecure ? '✅ Secure' : '⚠️  Using defaults'}`);
    
    const usingProductionDB = !this.mongodb.uri.includes('localhost');
    console.log(`   Database: ${usingProductionDB ? '✅ Production' : '⚠️  Development'}`);
    
    // Warnings and recommendations
    console.log('\n💡 ===== RECOMMENDATIONS =====');
    if (!jwtSecretsSecure && this.nodeEnv === 'production') {
      console.log('   ❌ CRITICAL: Change default JWT secrets in production!');
    }
    
    if (!usingProductionDB && this.nodeEnv === 'production') {
      console.log('   💡 Tip: Use MongoDB Atlas for production database');
    }
    
    if (this.urls.frontend.includes('localhost') && this.nodeEnv === 'production') {
      console.log('   💡 Tip: Update FRONTEND_URL to your production domain');
    }

    console.log('==========================================\n');
  },
  
  // Check if running in development mode
  isDevelopment() {
    return this.nodeEnv === 'development';
  },

  // Check if running in production mode
  isProduction() {
    return this.nodeEnv === 'production';
  }
};

// Enhanced validation for production
if (config.nodeEnv === 'production') {
  try {
    console.log('🔍 Validating production configuration...');
    config.validate();
    console.log('✅ Production configuration validation passed');
  } catch (error) {
    console.error('❌ Production configuration validation failed:', error.message);
    console.error('💡 Please check your environment variables and try again');
    process.exit(1);
  }
} else {
  // Development mode - validate but don't exit
  try {
    config.validate();
  } catch (error) {
    console.warn('⚠️  Configuration validation warnings (development mode):', error.message);
    console.log('🔄 Continuing in development mode despite warnings...');
  }
}

module.exports = config;