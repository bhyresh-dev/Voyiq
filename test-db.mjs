import fs from "fs";
import { createClient } from "@insforge/sdk";

const envLocal = fs.readFileSync(".env.local", "utf-8");
envLocal.split("\n").forEach(line => {
  if (line.trim() && !line.startsWith("#")) {
    const [key, ...vals] = line.split("=");
    process.env[key.trim()] = vals.join("=").trim();
  }
});

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL;
const insforgeKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;

const insforge = createClient({
  baseUrl: insforgeUrl,
  anonKey: insforgeKey,
});

async function run() {
  console.log("Testing customers query...");
  // We don't have a user ID here, let's just do a limit 1
  const custRes = await insforge.database.from("customers").select("*").limit(1);
  console.log("Customers result:", custRes);
  if (custRes.error) console.log("Customers Error Keys:", Object.keys(custRes.error), custRes.error.message);

  console.log("\nTesting trips query...");
  const tripRes = await insforge.database.from("trips").select("*").limit(1);
  console.log("Trips result:", tripRes);
  if (tripRes.error) console.log("Trips Error Keys:", Object.keys(tripRes.error), tripRes.error.message);
}

run().catch(console.error);
