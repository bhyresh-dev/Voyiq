
import { createClient } from "@insforge/sdk";

const insforgeUrl = process.env.NEXT_PUBLIC_INSFORGE_URL;
const insforgeKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY;

const insforge = createClient({
  baseUrl: insforgeUrl,
  anonKey: insforgeKey,
});

async function main() {
  const { data: authData, error: authError } = await insforge.auth.signInWithPassword({
    email: 'admin@voyiq.com', // guess
    password: 'password123'
  });
  
  if (authError) {
    console.log("Auth error, try user:", authError.message);
    return;
  }
  
  const user = authData.user;
  console.log("Logged in as:", user.id);
  
  const newCust = {
    created_by: user.id,
    customer_name: "Test User",
    dob: "1990-01-01",
    age: 36,
    phone: "1234567890",
    email: "test@example.com",
    id_type: "Passport",
    id_num: "12345",
    id_document_path: "",
    travel_style: "Balanced",
    budget_range: "Standard",
    food_preferences: "No Restrictions",
    accommodation_preferences: "4-Star Hotel",
    interests: "Testing",
  };
  
  const res = await insforge.database.from("customers").insert([newCust]).select();
  console.log("Insert result:", JSON.stringify(res, null, 2));
}

main();
