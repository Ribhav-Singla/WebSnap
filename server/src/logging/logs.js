// Request logs in MongoDB (collection requestLogs). A failed write never fails the request.
import { db } from "../core/db.js";

const collection = async () => (await db()).collection(process.env.MONGODB_LOGS_COLLECTION || "requestLogs");

export async function writeLog(entry) {
  try {
    await (await collection()).insertOne({ at: new Date(), ...entry });
  } catch (error) {
    console.error("Could not write log:", error.message);
  }
}

export async function readLogs({ status, q, limit = 200 }) {
  const filter = {};
  if (status) filter.status = Number(status);
  if (q) filter.goal = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  return (await collection()).find(filter).sort({ at: -1 }).limit(limit).toArray();
}
