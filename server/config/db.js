import mongoose from "mongoose";

let isDbConnected = false;
let lastDbError = "";

export async function connectDatabase() {
  const uri = (process.env.MONGODB_URI || "").trim();
  if (!uri) {
    isDbConnected = false;
    lastDbError = "MONGODB_URI is not set in server/.env";
    console.warn(lastDbError);
    return false;
  }

  try {
    await mongoose.connect(uri);
    isDbConnected = true;
    lastDbError = "";
    console.log("MongoDB connected successfully");
    return true;
  } catch (err) {
    isDbConnected = false;
    lastDbError = err?.message || "Failed to connect to MongoDB";
    console.error("MongoDB connection error:", lastDbError);
    return false;
  }
}

export async function connectToMongo() {
  return connectDatabase();
}

mongoose.connection.on("connected", () => {
  isDbConnected = true;
  lastDbError = "";
});

mongoose.connection.on("disconnected", () => {
  isDbConnected = false;
});

export function isMongoConnected() {
  return isDbConnected || mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  return {
    connected: isMongoConnected(),
    readyState: mongoose.connection.readyState,
    error: lastDbError,
  };
}