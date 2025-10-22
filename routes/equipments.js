const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Equipment = require('../model/equipment');

// Debug middleware - logs connection state for every request
router.use((req, res, next) => {
  const dbState = mongoose.connection.readyState;
  const stateMap = {
    0: 'disconnected',
    1: 'connected', 
    2: 'connecting',
    3: 'disconnecting'
  };
  console.log(`🔍 [${req.method}] ${req.path} - DB State: ${stateMap[dbState]}`);
  next();
});

// Ensure database connection before handling requests
const ensureDBConnection = async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    console.log('⚠️ Database not connected, attempting to connect...');
    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 20000,
      });
      console.log('✅ Database connection established');
    } catch (error) {
      console.error('❌ Failed to connect to database:', error.message);
      return res.status(500).json({
        success: false,
        message: 'Database connection failed',
        error: error.message
      });
    }
  }
  next();
};

// Apply to all routes
router.use(ensureDBConnection);

// GET all equipment
router.get('/', async (req, res) => {
  try {
    console.log('🚀 Fetching equipment with filters...');
    
    const { 
      category, 
      type, 
      available, 
      providerId, 
      minPrice, 
      maxPrice,
      limit = 50,
      page = 1
    } = req.query;
    
    // Build filter object
    let filter = { isActive: true };
    
    if (category) filter.category = category;
    if (type) filter.type = type;
    if (available !== undefined) filter.available = available === 'true';
    if (providerId) filter.providerId = providerId;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }
    
    console.log('🔍 Query filter:', JSON.stringify(filter, null, 2));
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const equipment = await Equipment.find(filter)
      .populate('providerId', 'name businessName rating contact phone email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const totalCount = await Equipment.countDocuments(filter);
    
    console.log(`✅ Found ${equipment.length} equipment items out of ${totalCount} total`);
    
    res.json({
      success: true,
      data: equipment,
      count: equipment.length,
      totalCount: totalCount,
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / parseInt(limit)),
      hasNextPage: skip + equipment.length < totalCount,
      hasPrevPage: page > 1
    });
    
  } catch (error) {
    console.error('❌ Error fetching equipment:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching equipment', 
      error: error.message 
    });
  }
});

// GET equipment by ID
router.get('/:id', async (req, res) => {
  try {
    console.log(`🔍 Fetching equipment with ID: ${req.params.id}`);
    
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid equipment ID format' 
      });
    }
    
    const equipment = await Equipment.findById(req.params.id)
      .populate('providerId', 'name businessName phone email rating reviewCount address');
    
    if (!equipment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Equipment not found' 
      });
    }
    
    console.log(`✅ Found equipment: ${equipment.name}`);
    
    res.json({
      success: true,
      data: equipment
    });
  } catch (error) {
    console.error('Error fetching equipment:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching equipment', 
      error: error.message 
    });
  }
});

// POST create new equipment
router.post('/', async (req, res) => {
  try {
    console.log('🆕 Creating new equipment...');
    
    const { 
      name, category, type, description, price, address,
      providerId, providerEmail, providerName,
      specifications, images, available 
    } = req.body;
    
    // Validate required fields
    const requiredFields = ['name', 'category', 'type', 'price', 'address', 'providerId'];
    const missingFields = requiredFields.filter(field => !req.body[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: `Missing required fields: ${missingFields.join(', ')}` 
      });
    }
    
    // Create new equipment
    const newEquipment = new Equipment({
      name,
      category,
      type,
      description,
      price: parseFloat(price),
      address,
      providerId,
      providerEmail,
      providerName,
      specifications: specifications || {},
      images: images || [],
      available: available !== undefined ? available : true
    });
    
    const savedEquipment = await newEquipment.save();
    
    // Update provider's equipment count
    try {
      const Provider = require('../model/provider');
      await Provider.findByIdAndUpdate(
        providerId,
        { $inc: { totalEquipment: 1 } }
      );
      console.log('✅ Updated provider equipment count');
    } catch (providerError) {
      console.warn('⚠️ Could not update provider equipment count:', providerError.message);
    }
    
    console.log(`✅ Equipment created successfully: ${savedEquipment.name}`);
    
    res.status(201).json({
      success: true,
      message: 'Equipment created successfully',
      data: savedEquipment
    });
  } catch (error) {
    console.error('Error creating equipment:', error);
    res.status(400).json({ 
      success: false, 
      message: 'Error creating equipment', 
      error: error.message 
    });
  }
});

// PUT update equipment
router.put('/:id', async (req, res) => {
  try {
    console.log(`✏️ Updating equipment: ${req.params.id}`);
    
    const { 
      name, category, type, description, price, address,
      specifications, images, available, condition 
    } = req.body;
    
    const updateData = {};
    if (name) updateData.name = name;
    if (category) updateData.category = category;
    if (type) updateData.type = type;
    if (description !== undefined) updateData.description = description;
    if (price) updateData.price = parseFloat(price);
    if (address) updateData.address = address;
    if (specifications) updateData.specifications = specifications;
    if (images) updateData.images = images;
    if (available !== undefined) updateData.available = available;
    if (condition) updateData.condition = condition;
    
    const updatedEquipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );
    
    if (!updatedEquipment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Equipment not found' 
      });
    }
    
    console.log(`✅ Equipment updated: ${updatedEquipment.name}`);
    
    res.json({
      success: true,
      message: 'Equipment updated successfully',
      data: updatedEquipment
    });
  } catch (error) {
    console.error('Error updating equipment:', error);
    res.status(400).json({ 
      success: false, 
      message: 'Error updating equipment', 
      error: error.message 
    });
  }
});

// PATCH update equipment (partial update)
router.patch('/:id', async (req, res) => {
  try {
    console.log(`🔧 Partial update for equipment: ${req.params.id}`);
    
    const updates = req.body;
    
    // Convert price to number if present
    if (updates.price) {
      updates.price = parseFloat(updates.price);
    }
    
    const updatedEquipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );
    
    if (!updatedEquipment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Equipment not found' 
      });
    }
    
    res.json({
      success: true,
      message: 'Equipment updated successfully',
      data: updatedEquipment
    });
  } catch (error) {
    console.error('Error updating equipment:', error);
    res.status(400).json({ 
      success: false, 
      message: 'Error updating equipment', 
      error: error.message 
    });
  }
});

// DELETE equipment (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    console.log(`🗑️ Soft deleting equipment: ${req.params.id}`);
    
    const equipment = await Equipment.findByIdAndUpdate(
      req.params.id,
      { isActive: false, available: false },
      { new: true }
    );
    
    if (!equipment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Equipment not found' 
      });
    }
    
    // Update provider's equipment count
    try {
      const Provider = require('../model/provider');
      await Provider.findByIdAndUpdate(
        equipment.providerId,
        { $inc: { totalEquipment: -1 } }
      );
      console.log('✅ Updated provider equipment count after deletion');
    } catch (providerError) {
      console.warn('⚠️ Could not update provider equipment count:', providerError.message);
    }
    
    console.log(`✅ Equipment soft deleted: ${equipment.name}`);
    
    res.json({
      success: true,
      message: 'Equipment deleted successfully',
      data: equipment
    });
  } catch (error) {
    console.error('Error deleting equipment:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error deleting equipment', 
      error: error.message 
    });
  }
});

// GET equipment by category
router.get('/category/:category', async (req, res) => {
  try {
    console.log(`📂 Fetching equipment by category: ${req.params.category}`);
    
    const equipment = await Equipment.find({ 
      category: req.params.category,
      isActive: true,
      available: true 
    }).populate('providerId', 'name businessName rating');
    
    console.log(`✅ Found ${equipment.length} items in category: ${req.params.category}`);
    
    res.json({
      success: true,
      data: equipment,
      count: equipment.length,
      category: req.params.category
    });
  } catch (error) {
    console.error('Error fetching equipment by category:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error fetching equipment by category', 
      error: error.message 
    });
  }
});

// GET equipment search
router.get('/search/:query', async (req, res) => {
  try {
    const query = req.params.query;
    console.log(`🔍 Searching equipment for: "${query}"`);
    
    const equipment = await Equipment.find({
      $and: [
        { isActive: true },
        {
          $or: [
            { name: { $regex: query, $options: 'i' } },
            { description: { $regex: query, $options: 'i' } },
            { category: { $regex: query, $options: 'i' } },
            { type: { $regex: query, $options: 'i' } }
          ]
        }
      ]
    }).populate('providerId', 'name businessName rating');
    
    console.log(`✅ Search found ${equipment.length} results for: "${query}"`);
    
    res.json({
      success: true,
      data: equipment,
      count: equipment.length,
      query: query
    });
  } catch (error) {
    console.error('Error searching equipment:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error searching equipment', 
      error: error.message 
    });
  }
});

// TEST endpoint - Simple query without complex filters
router.get('/test/simple', async (req, res) => {
  try {
    console.log('🧪 Testing simple equipment query...');
    
    const equipment = await Equipment.find({})
      .limit(5)
      .select('name category type price available');
    
    console.log(`✅ Simple test found ${equipment.length} items`);
    
    res.json({
      success: true,
      data: equipment,
      count: equipment.length,
      note: 'Simple test query successful'
    });
    
  } catch (error) {
    console.error('❌ Simple test failed:', error);
    
    // Fallback mock data
    const mockEquipment = [
      {
        _id: '1',
        name: 'John Deere Tractor',
        category: 'Tractors',
        type: 'Utility Tractor',
        price: 200,
        available: true
      },
      {
        _id: '2',
        name: 'Combine Harvester',
        category: 'Harvesters',
        type: 'Combine Harvester',
        price: 500,
        available: true
      }
    ];
    
    res.json({
      success: true,
      data: mockEquipment,
      count: mockEquipment.length,
      note: 'Using mock data - DB connection issue'
    });
  }
});

// Health check endpoint
router.get('/health/check', async (req, res) => {
  try {
    const dbState = mongoose.connection.readyState;
    const stateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };
    
    // Test a simple query
    const count = await Equipment.countDocuments({});
    
    res.json({
      success: true,
      database: {
        state: stateMap[dbState],
        readyState: dbState,
        equipmentCount: count
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.json({
      success: false,
      database: {
        state: 'error',
        error: error.message
      },
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;