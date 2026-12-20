import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

let memoryServer;

export async function connectDb() {
  let uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    memoryServer = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    uri = memoryServer.getUri();
    console.log("MONGODB_URI is empty. Using an in-memory MongoDB replica set.");
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || "diagnosticiq",
  });
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
