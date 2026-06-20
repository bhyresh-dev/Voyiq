import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateTripRequest } from "./src/lib/tripRequestValidation.mjs";

test("trip requests are normalized and bounded", () => {
  const result = validateTripRequest({
    fromCity: " Mumbai ",
    toCity: "Delhi",
    days: 3,
    interests: " museums ",
  });
  assert.equal(result.fromCity, "Mumbai");
  assert.equal(result.days, 3);
  assert.throws(() => validateTripRequest({ fromCity: "A", toCity: "B", days: 0 }));
  assert.throws(() => validateTripRequest({ fromCity: "Mumbai", toCity: "Delhi", days: 8 }));
  assert.throws(() => validateTripRequest({
    fromCity: "Mumbai",
    toCity: "Delhi",
    days: 3,
    history: Array.from({ length: 11 }, () => ({})),
  }));
  assert.throws(() => validateTripRequest({
    fromCity: "Mumbai",
    toCity: "Delhi",
    days: 3,
    history: [{ sender: "system", text: "invalid" }],
  }));
});

test("public signup cannot select or write an admin role", async () => {
  const page = await readFile("src/app/page.tsx", "utf8");
  assert.doesNotMatch(page, /Administrator \(Admin\)|authRole|getPublicUrl/);
  assert.match(page, /role: "user"/);
  assert.match(page, /insforge\.database\.from\("users"\)\.upsert/);
});

test("expensive and document API methods require authentication", async () => {
  const route = await readFile("src/app/api/generate-trip/route.ts", "utf8");
  assert.equal((route.match(/await requireUser\(req\)/g) ?? []).length, 3);
  assert.match(route, /enforceTripGenerationRateLimit/);
  assert.match(route, /createSignedUrl\(documentPath, 60\)/);
  assert.doesNotMatch(route, /getPublicUrl/);
});

test("database and storage policies enforce server-side boundaries in schema.sql", async () => {
  const schema = await readFile("schema.sql", "utf8");
  // Check RLS enablement
  assert.match(schema, /ALTER TABLE public\.users ENABLE ROW LEVEL SECURITY;/);
  assert.match(schema, /ALTER TABLE public\.customers ENABLE ROW LEVEL SECURITY;/);
  assert.match(schema, /ALTER TABLE public\.trips ENABLE ROW LEVEL SECURITY;/);
  
  // Check default role and CHECK constraint
  assert.match(schema, /role TEXT DEFAULT 'user' CHECK \(role IN \('user', 'admin'\)\)/);
  
  // Check user RLS select/update/insert policies
  assert.match(schema, /CREATE POLICY "Users can view own profile" ON public\.users FOR SELECT USING \(auth\.uid\(\) = id\);/);
  assert.match(schema, /CREATE POLICY "Users can update own profile" ON public\.users FOR UPDATE USING \(auth\.uid\(\) = id\);/);
  assert.match(schema, /CREATE POLICY "Users can insert own profile" ON public\.users FOR INSERT WITH CHECK \(auth\.uid\(\) = id\);/);
  
  // Check customers RLS policy uses created_by = auth.uid()
  assert.match(schema, /CREATE POLICY "Users can view own customers" ON public\.customers FOR SELECT USING \(auth\.uid\(\) = created_by\);/);
  
  // Check trips RLS policy uses user_id = auth.uid()
  assert.match(schema, /CREATE POLICY "Users can view own trips" ON public\.trips FOR SELECT USING \(auth\.uid\(\) = user_id\);/);
});
