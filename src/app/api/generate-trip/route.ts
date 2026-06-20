import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/serverAuth";
import { enforceTripGenerationRateLimit } from "@/lib/rateLimit";
import { insforge } from "@/lib/insforge";
import { createServerClient } from "@insforge/sdk/ssr";
import { validateTripRequest } from "@/lib/tripRequestValidation.mjs";

const DOCUMENT_BUCKET = "documents";
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function unauthorized(error: unknown) {
  const message = error instanceof Error ? error.message : "Authentication failed.";
  return NextResponse.json({ success: false, error: message }, { status: 401 });
}

export async function GET(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return unauthorized(error);
  }

  const documentPath = new URL(req.url).searchParams.get("documentPath") ?? "";
  if (!documentPath || (!documentPath.startsWith(`${user.id}/`) && user.role !== "admin")) {
    return NextResponse.json({ success: false, error: "Document access denied." }, { status: 403 });
  }

  const { data, error } = await insforge.storage
    .from(DOCUMENT_BUCKET)
    .createSignedUrl(documentPath, 60);

  if (error || !data) return NextResponse.json({ success: false, error: "Document not found." }, { status: 404 });
  return NextResponse.json({ success: true, signedUrl: data.signedUrl });
}

export async function PUT(req: Request) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return unauthorized(error);
  }

  const formData = await req.formData();
  const document = formData.get("document");
  if (!(document instanceof File)) {
    return NextResponse.json({ success: false, error: "A document file is required." }, { status: 400 });
  }
  if (!ALLOWED_DOCUMENT_TYPES.has(document.type) || document.size > MAX_DOCUMENT_SIZE) {
    return NextResponse.json(
      { success: false, error: "Documents must be PDF, JPEG, PNG, or WebP and no larger than 10 MB." },
      { status: 400 },
    );
  }

  const extension = document.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const documentPath = `${user.id}/${randomUUID()}.${extension}`;

  const { error } = await insforge.storage.from(DOCUMENT_BUCKET).upload(
    documentPath,
    document, // passing File object directly instead of Buffer
  );

  if (error) {
    console.error("Private document upload failed:", error);
    return NextResponse.json({ success: false, error: "Document upload failed." }, { status: 500 });
  }
  return NextResponse.json({ success: true, documentPath });
}

const MOCK_DESTINATIONS: Record<string, { lat: number; lng: number; spots: string[] }> = {
  delhi: {
    lat: 28.6139,
    lng: 77.209,
    spots: ["India Gate", "Red Fort", "Qutub Minar", "Lotus Temple", "Humayun's Tomb", "Chandni Chowk", "Akshardham Temple", "National Museum", "Lodhi Gardens"],
  },
  mumbai: {
    lat: 19.076,
    lng: 72.8777,
    spots: ["Gateway of India", "Marine Drive", "Siddhivinayak Temple", "Elephanta Caves", "Haji Ali Dargah", "Colaba Causeway", "Kanheri Caves", "Chhatrapati Shivaji Terminus", "Crawford Market"],
  },
  bangalore: {
    lat: 12.9716,
    lng: 77.5946,
    spots: ["Bangalore Palace", "Lalbagh Botanical Garden", "Cubbon Park", "Tipu Sultan's Palace", "Bannerghatta National Park", "Nandi Hills", "Visvesvaraya Museum", "Commercial Street", "Bull Temple"],
  },
  london: {
    lat: 51.5074,
    lng: -0.1278,
    spots: ["British Museum", "Tower Bridge", "London Eye", "Big Ben & Westminster", "Buckingham Palace", "Hyde Park", "Tate Modern", "St. Paul's Cathedral", "Covent Garden"],
  },
  "new york": {
    lat: 40.7128,
    lng: -74.006,
    spots: ["Statue of Liberty", "Central Park", "Times Square", "Empire State Building", "Metropolitan Museum", "Brooklyn Bridge", "High Line Park", "MoMA", "Rockefeller Center"],
  },
  paris: {
    lat: 48.8566,
    lng: 2.3522,
    spots: ["Eiffel Tower", "Louvre Museum", "Notre-Dame Cathedral", "Arc de Triomphe", "Champs-Élysées", "Sacré-Cœur", "Musée d'Orsay", "Palace of Versailles", "Latin Quarter"],
  },
  tokyo: {
    lat: 35.6762,
    lng: 139.6503,
    spots: ["Senso-ji Temple", "Shibuya Crossing", "Tokyo Tower", "Meiji Shrine", "Shinjuku Gyoen", "Imperial Palace", "Tsukiji Outer Market", "Akihabara Electric Town", "Odaiba District"],
  },
};

const getCoords = (city: string) => {
  const clean = city.toLowerCase().trim();
  if (MOCK_DESTINATIONS[clean]) return MOCK_DESTINATIONS[clean];

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = clean.charCodeAt(i) + ((hash << 5) - hash);
  }
  const lat = 10 + (Math.abs(hash % 40));
  const lng = 70 + (Math.abs((hash >> 2) % 50));
  return {
    lat,
    lng,
    spots: ["Downtown Center", "Historical Museum", "City Park", "Local Food Market", "Scenic Outlook", "Cultural Village", "Art Gallery", "Botanical Conservatory", "Harbor Viewpoint"],
  };
};

async function processBackgroundGeneration(requestData: any, user: any, isMock: boolean, apiKey: string | undefined, token: string) {
  const { tripId, fromCity, toCity, days, interests, history, previousOptions, templateData } = requestData;
  const daysCount = days;
  const isRefinement = history && history.length > 0 && previousOptions;
  
  const authClient = createServerClient({ accessToken: token });

  try {
    let finalItinerary;

    if (isMock) {
      await new Promise((res) => setTimeout(res, 3000)); // Simulate longer work
      const dest = getCoords(toCity);
      const mockDays = [];
      for (let d = 1; d <= daysCount; d++) {
        mockDays.push({
          dayNumber: d,
          primarySchedule: [
            {
              locationName: dest.spots[(d * 2 - 2) % dest.spots.length],
              description: `Morning exploration at ${dest.spots[(d * 2 - 2) % dest.spots.length]}`,
              arrivalTime: "09:30 AM",
              recommendedDuration: "2 hours",
              distanceFromPrevious: d === 1 ? "15 km from Airport" : "5 km from hotel",
              travelTimeFromPrevious: "30 mins",
              entryFee: 500,
              activityCost: 200,
              foodCost: 300,
              bestVisitingTime: "Early Morning",
              tips: "Buy tickets online to skip the line.",
              latitude: dest.lat + (d * 0.015),
              longitude: dest.lng + (d * 0.012),
              status: "pending"
            }
          ],
          alternativeOptions: ["Local Museum", "City Park Walk"],
          breakfast: "Hotel Buffet",
          lunch: "Street Food",
          dinner: "Fine Dining",
          localSpecialties: ["Local Curry"],
          suggestedCafes: ["Cafe Central"],
          dailySummary: `Day ${d} covers the major highlights.`,
          totalDistance: "25 km",
          totalTravelTime: "1.5 hours",
          estimatedDailyBudget: 2700,
          recommendedStay: `${toCity} Central Hotel`
        });
      }

      finalItinerary = {
        tripBudget: { total: 2700 * daysCount + 15000, accommodation: 10000, transportation: 5000, food: 2000 * daysCount, activity: 700 * daysCount },
        packingRecommendations: ["Comfortable shoes"],
        bestTimeToVisit: "October to March",
        travelNotes: "Keep local currency handy.",
        days: mockDays
      };
    } else {
      const ai = new GoogleGenAI({ apiKey: apiKey });
      const baseSystemPrompt = `You are a premium travel consultant. Output ONLY a valid JSON object containing a detailed itinerary.
{
  "tripBudget": { "total": number, "accommodation": number, "transportation": number, "food": number, "activity": number },
  "packingRecommendations": ["string"],
  "bestTimeToVisit": "string",
  "travelNotes": "string",
  "days": [{
    "dayNumber": number,
    "primarySchedule": [{ "locationName": "string", "description": "string", "arrivalTime": "HH:MM", "recommendedDuration": "string", "distanceFromPrevious": "string", "travelTimeFromPrevious": "string", "entryFee": number, "activityCost": number, "foodCost": number, "bestVisitingTime": "string", "tips": "string", "latitude": number, "longitude": number, "status": "pending" }],
    "alternativeOptions": ["string"], "breakfast": "string", "lunch": "string", "dinner": "string", "localSpecialties": ["string"], "suggestedCafes": ["string"], "dailySummary": "string", "totalDistance": "string", "totalTravelTime": "string", "estimatedDailyBudget": number, "recommendedStay": "string"
  }]
}`;
      
      let templateInstructions = "";
      if (templateData) {
        templateInstructions = `\n\nTEMPLATE CONSTRAINTS:\n- Travel Style: ${templateData.travelStyle}\n- Priority Focus: ${templateData.priority?.join(', ')}`;
      }

      const systemPrompt = isRefinement ? `${baseSystemPrompt}\n\nYou are refining an existing itinerary.${templateInstructions}` : `${baseSystemPrompt}${templateInstructions}`;
      const promptContext = isRefinement
        ? `Previous Itinerary: ${JSON.stringify(previousOptions, null, 2)}\n\nUser Request: ${interests}`
        : `Generate a single optimized ${daysCount}-day itinerary from ${fromCity} to ${toCity} with the theme: ${interests || "Exploration"}. Ensure real coordinates.`;

      const completion = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: promptContext,
        config: { systemInstruction: systemPrompt, temperature: 0.2 }
      });

      const content = completion.text || "";
      const sanitized = (content.match(/\{[\s\S]*\}/)?.[0] || content.replace(/```json/g, "").replace(/```/g, "")).trim();
      finalItinerary = JSON.parse(sanitized);
    }

    // Success: Update database trip record
    const aiResponseMsg = {
      sender: "system",
      message: `Awesome! I've crafted a comprehensive professional itinerary based on your prompt. You can inspect the detailed daily schedules, budget, and alternatives.`,
      timestamp: new Date().toISOString()
    };

    const flatWaypoints = finalItinerary.days.flatMap((day: any) => day.primarySchedule.map((wp: any) => ({
      day: day.dayNumber,
      time: wp.arrivalTime,
      locationName: wp.locationName,
      latitude: wp.latitude,
      longitude: wp.longitude,
      activity: wp.description,
      cost: wp.activityCost + wp.entryFee + wp.foodCost,
      status: "pending"
    })));

    // Fetch existing history to append
    const { data: currentTrip } = await authClient.database.from("trips").select("chat_history").eq("id", tripId).single();
    const updatedHistory = [...(currentTrip?.chat_history || []), aiResponseMsg];

    await authClient.database.from("trips").update({
      status: "draft",
      itinerary: finalItinerary,
      waypoints: flatWaypoints,
      chat_history: updatedHistory,
      budget: finalItinerary.tripBudget.total,
    }).eq("id", tripId);

  } catch (error: any) {
    console.error("Background Job Error:", error);
    // On failure, revert status so user can retry
    const errorMsg = { sender: "system", message: `Generation failed: ${error.message || "Unknown error"}. Please try again.`, timestamp: new Date().toISOString() };
    try {
      const { data: currentTrip } = await authClient.database.from("trips").select("chat_history").eq("id", tripId).single();
      await authClient.database.from("trips").update({
        status: "draft",
        chat_history: [...(currentTrip?.chat_history || []), errorMsg]
      }).eq("id", tripId);
    } catch (e) {
      console.error("Failed to write error message to DB", e);
    }
  }
}

export async function POST(req: Request) {
  let user;
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.match(/^Bearer (.+)$/i)?.[1] || "";
  
  try { user = await requireUser(req); } catch (e) { return unauthorized(e); }

  try {
    if (!(await enforceTripGenerationRateLimit(req, user.id))) {
      return NextResponse.json({ success: false, error: "Trip generation limit reached." }, { status: 429 });
    }
  } catch (error) {
    return NextResponse.json({ success: false, error: "Security service unavailable." }, { status: 503 });
  }

  let requestData;
  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 150_000) throw new Error("Request body too large.");
    requestData = await req.json();
  } catch (error) {
    return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400 });
  }

  const { tripId } = requestData;
  if (!tripId) {
    return NextResponse.json({ success: false, error: "tripId is required for background generation." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const isMock = !apiKey || apiKey.includes("your-gemini-key");
  
  const authClient = createServerClient({ accessToken: token });

  // Set status to generating immediately
  await authClient.database.from("trips").update({ status: "generating" }).eq("id", tripId);

  // Await the generation process to prevent Vercel from freezing/aborting it before completion
  await processBackgroundGeneration(requestData, user, isMock, apiKey, token).catch(console.error);

  return NextResponse.json({ success: true, tripId, message: "Generation complete." });
}

export async function PATCH(req: Request) {
  try {
    await requireUser(req);
    const { message } = await req.json();
    
    // For now, return a mock response for the journey tracker chat
    return NextResponse.json({
      success: true,
      reply: `I received your message: "${message}". The support team will review this shortly.`
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Chat failed.";
    return NextResponse.json({ success: false, error: msg }, { status: 401 });
  }
}
