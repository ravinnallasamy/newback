/**
 * MongoDB Connection Configuration
 */

const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    console.error("❌ Missing MONGO_URI in .env file");
    process.exit(1);
  }

  try {
    console.log(`⏳ Connecting to MongoDB...`);
    await mongoose.connect(uri);
    console.log(`✅ MongoDB Connected Successfully to: ${uri.includes('mongodb+srv') ? 'Atlas Cluster' : uri}`);
  } catch (err) {
    console.error(`❌ MongoDB Connection Error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
