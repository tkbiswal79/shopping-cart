const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is missing in .env");
  }

  console.log("Connecting to MongoDB...");
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000, // Force an error after 5s instead of hanging/exiting silently
  });
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
};

module.exports = connectDB;
