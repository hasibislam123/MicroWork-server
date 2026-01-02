const { MongoClient, ServerApiVersion } = require('mongodb');
const bcrypt = require('bcryptjs');

// MongoDB connection
const uri = "mongodb+srv://microwork:yTauTDq8LuJHVv3M@ggbd.znymale.mongodb.net/?appName=ggbd";
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function seedUsers() {
  try {
    await client.connect();
    console.log("Connected to MongoDB successfully!");
    
    // Get database and collection reference - using the correct database name
    const db = client.db('MicroWork'); // Changed from 'microwork' to 'MicroWork'
    const userCollection = db.collection('users');
    
    // Check if test user already exists
    const existingUser = await userCollection.findOne({ email: 'test@example.com' });
    
    if (existingUser) {
      console.log("Test user already exists");
    } else {
      // Hash the password before storing
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash('password123', saltRounds);
      
      // Create a test user
      const testUser = {
        name: 'Test User',
        email: 'test@example.com',
        password: hashedPassword, // Store hashed password
        coins: 100,
        tasksCompleted: 5,
        rating: 4.5,
        createdAt: new Date()
      };
      
      const result = await userCollection.insertOne(testUser);
      console.log("Test user created successfully:", result.insertedId);
    }
    
    // Also create another test user
    const existingUser2 = await userCollection.findOne({ email: 'user@example.com' });
    
    if (existingUser2) {
      console.log("Second test user already exists");
    } else {
      // Hash the password before storing
      const saltRounds = 10;
      const hashedPassword2 = await bcrypt.hash('password123', saltRounds);
      
      const testUser2 = {
        name: 'John Doe',
        email: 'user@example.com',
        password: hashedPassword2,
        coins: 150,
        tasksCompleted: 8,
        rating: 4.8,
        createdAt: new Date()
      };
      
      const result2 = await userCollection.insertOne(testUser2);
      console.log("Second test user created successfully:", result2.insertedId);
    }
    
    console.log("Database seeding completed!");
  } catch (error) {
    console.error("Error during seeding:", error);
  } finally {
    await client.close();
  }
}

seedUsers();