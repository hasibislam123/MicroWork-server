require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const uri = process.env.MONGODB_URI;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

// Connect to MongoDB
async function connectDB() {
  try {
    await client.connect();
    console.log("Connected to MongoDB successfully!");
    
    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    process.exit(1);
  }
}

connectDB();

// Get database reference - using the correct database name
const db = client.db('MicroWork'); // Changed from 'microwork' to 'MicroWork'

// Routes
app.get('/', (req, res) => {
  res.send('Welcome to the Micro Work API!');
});

// Test route to verify the server is running
app.get('/api/test', (req, res) => {
  res.json({ message: 'API is working!' });
});

// Route to list all available routes for debugging
app.get('/api/routes', (req, res) => {
  const routes = app._router.stack
    .filter(r => r.route)
    .map(r => ({
      method: Object.keys(r.route.methods)[0].toUpperCase(),
      path: r.route.path
    }));
  
  res.json({ routes });
});

// User login route - Creates/updates user in MongoDB upon Firebase authentication
app.post('/api/login', async (req, res) => {
  try {
    console.log('Login request received:', req.body); // Debug log
    const { email, name, firebaseUid } = req.body; // Expecting Firebase authenticated user info
    
    // Find or create user in MongoDB based on Firebase UID
    const userCollection = db.collection('users');
    
    // First, try to find the user by Firebase UID or email
    let user = await userCollection.findOne({ 
      $or: [
        { firebaseUid: firebaseUid },
        { email: email }
      ]
    });
    
    if (!user) {
      // If user doesn't exist in MongoDB, create a new profile
      // This happens when a user logs in for the first time
      const newUser = {
        name: name || email.split('@')[0], // Use name from Firebase or part of email
        email: email,
        firebaseUid: firebaseUid, // Store Firebase UID for future reference
        coins: 0,
        tasksCompleted: 0,
        rating: 0,
        createdAt: new Date(),
        lastLogin: new Date()
      };
      
      const result = await userCollection.insertOne(newUser);
      user = { ...newUser, _id: result.insertedId };
      
      console.log('New user created in MongoDB:', email);
    } else {
      // Update last login time if user exists
      await userCollection.updateOne(
        { _id: new ObjectId(user._id) },
        { $set: { lastLogin: new Date() } }
      );
      
      // Update name if it has changed
      if (name && user.name !== name) {
        await userCollection.updateOne(
          { _id: new ObjectId(user._id) },
          { $set: { name: name } }
        );
      }
    }
    
    // Return user data
    const userData = {
      _id: user._id,
      name: user.name,
      email: user.email,
      firebaseUid: user.firebaseUid,
      coins: user.coins || 0,
      tasksCompleted: user.tasksCompleted || 0,
      rating: user.rating || 0
    };
    
    console.log('Login successful for user:', email); // Debug log
    res.json({ 
      success: true, 
      user: userData,
      message: 'Login successful'
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login', error: error.message });
  }
});

// User registration route - Alternative for creating user profiles
app.post('/api/register', async (req, res) => {
  try {
    console.log('Registration request received:', req.body); // Debug log
    const { name, email, firebaseUid } = req.body;
    
    // Check if user already exists in MongoDB
    const userCollection = db.collection('users');
    const existingUser = await userCollection.findOne({ 
      $or: [
        { email: email },
        { firebaseUid: firebaseUid }
      ]
    });
    
    if (existingUser) {
      return res.status(409).json({ message: 'User already exists' });
    }
    
    // Validate required fields
    if (!name || !email) {
      return res.status(400).json({ message: 'Name and email are required' });
    }
    
    // Create new user in MongoDB
    const newUser = {
      name,
      email,
      firebaseUid, // Store Firebase UID for future reference
      coins: 0,
      tasksCompleted: 0,
      rating: 0,
      createdAt: new Date(),
      lastLogin: new Date()
    };
    
    const result = await userCollection.insertOne(newUser);
    
    // Return user data
    const userData = {
      _id: result.insertedId,
      name: newUser.name,
      email: newUser.email,
      firebaseUid: newUser.firebaseUid,
      coins: newUser.coins,
      tasksCompleted: newUser.tasksCompleted,
      rating: newUser.rating
    };
    
    console.log('Registration successful for user:', email);
    res.status(201).json({ 
      success: true, 
      user: userData,
      message: 'Registration successful'
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
});

// Get user profile by ID
app.get('/api/user/:id', async (req, res) => {
  try {
    const userId = req.params.id;
    
    const userCollection = db.collection('users');
    const user = await userCollection.findOne({ _id: new ObjectId(userId) });
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Return user data
    const userData = {
      _id: user._id,
      name: user.name,
      email: user.email,
      firebaseUid: user.firebaseUid,
      coins: user.coins || 0,
      tasksCompleted: user.tasksCompleted || 0,
      rating: user.rating || 0
    };
    
    res.json({ 
      success: true, 
      user: userData
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error fetching user', error: error.message });
  }
});

// Update user coins
app.put('/api/user/:id/coins', async (req, res) => {
  try {
    const userId = req.params.id;
    const { coins } = req.body;
    
    const userCollection = db.collection('users');
    const result = await userCollection.updateOne(
      { _id: new ObjectId(userId) },
      { $set: { coins: coins } }
    );
    
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({ 
      success: true, 
      message: 'Coins updated successfully'
    });
  } catch (error) {
    console.error('Update coins error:', error);
    res.status(500).json({ message: 'Server error updating coins', error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log('Available routes:');
  console.log('GET  /');
  console.log('GET  /api/test');
  console.log('GET  /api/routes');
  console.log('POST /api/login');
  console.log('POST /api/register');
  console.log('GET  /api/user/:id');
  console.log('PUT  /api/user/:id/coins');
});

module.exports = app;