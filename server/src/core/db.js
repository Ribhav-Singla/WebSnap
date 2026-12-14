// One MongoDB connection, reused by every request (also across warm serverless invocations).
import { MongoClient } from "mongodb";

let connecting;

export async function db() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI in server/.env (see .env.example).");
  connecting ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }).connect().catch((error) => {
    connecting = undefined; // let the next request try again
    throw error;
  });
  const client = await connecting;
  return client.db(process.env.MONGODB_DB || undefined); // default: the database named in the URI
}
