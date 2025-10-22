// seed-equipment.js - Minimal test data
require('dotenv').config();
const mongoose = require('mongoose');
const Equipment = require('./model/equipment');

const sampleEquipment = [
  {
    name: "John Deere Tractor",
    category: "Tractors",
    type: "Utility Tractor",
    description: "75 HP tractor for farming operations",
    price: 200,
    priceUnit: "hour",
    address: "Coimbatore, Tamil Nadu",
    available: true,
    providerId: new mongoose.Types.ObjectId(),
    providerEmail: "test@example.com",
    providerName: "Test Provider"
  },
  {
    name: "Combine Harvester",
    category: "Harvesters", 
    type: "Combine Harvester",
    description: "For rice and wheat harvesting",
    price: 500,
    priceUnit: "hour",
    address: "Madurai, Tamil Nadu",
    available: true,
    providerId: new mongoose.Types.ObjectId(),
    providerEmail: "test2@example.com",
    providerName: "Test Provider 2"
  },
  {
    name: "Seed Drill Machine",
    category: "Planters",
    type: "Seed Drill", 
    description: "Precision seed drill for sowing",
    price: 100,
    priceUnit: "hour",
    address: "Chennai, Tamil Nadu",
    available: true,
    providerId: new mongoose.Types.ObjectId(),
    providerEmail: "test3@example.com",
    providerName: "Test Provider 3"
  }
];

async function seedDatabase() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing equipment
    await Equipment.deleteMany({});
    console.log('🧹 Cleared existing equipment');

    // Insert sample equipment
    const equipment = await Equipment.insertMany(sampleEquipment);
    console.log(`✅ Added ${equipment.length} sample equipment items`);

    console.log('\n📦 Added Equipment:');
    equipment.forEach(item => {
      console.log(`   • ${item.name} - ₹${item.price}/${item.priceUnit}`);
    });

    console.log('\n🎉 Database seeded successfully!');
    console.log('🌐 Test your API: http://localhost:5000/api/equipments');
    
    process.exit(0);

  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();