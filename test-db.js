// test-db.js - Simple MongoDB connection test
require('dotenv').config();
const mongoose = require('mongoose');

console.log('🔗 Testing MongoDB Connection...');
console.log('Connection URL:', process.env.MONGODB_URI?.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'));

async function testConnection() {
  try {
    // Simple connection with timeout
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000, // 10 seconds
      socketTimeoutMS: 15000,
    });
    
    console.log('✅ SUCCESS: MongoDB Connected!');
    console.log('📍 Host:', mongoose.connection.host);
    console.log('🗃️ Database:', mongoose.connection.db?.databaseName);
    
    // Test a simple query
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('📂 Collections:', collections.map(c => c.name));
    
    process.exit(0); // Success exit
    
  } catch (error) {
    console.log('❌ FAILED: MongoDB Connection Error');
    console.log('Error Name:', error.name);
    console.log('Error Message:', error.message);
    console.log('Error Code:', error.code);
    
    process.exit(1); // Error exit
  }
}

testConnection();