// Add this to your app.js or routes
app.get('/api/debug-db', async (req, res) => {
  const mongoose = require('mongoose');
  
  console.log('🔗 Testing MongoDB connection...');
  console.log('Connection string:', process.env.MONGODB_URI?.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'));
  
  try {
    // Test with shorter timeout
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 15000
    });
    
    const dbStatus = mongoose.connection.readyState;
    const statusMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting', 
      3: 'disconnecting'
    };
    
    res.json({
      success: true,
      message: '✅ MongoDB connected successfully!',
      connectionStatus: statusMap[dbStatus],
      dbName: mongoose.connection.db?.databaseName,
      host: mongoose.connection.host
    });
    
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error);
    res.json({
      success: false,
      error: error.message,
      errorCode: error.code,
      errorName: error.name
    });
  }
});