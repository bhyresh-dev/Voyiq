import { NextResponse } from "next/server";
import OpenAI from "openai";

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

export async function POST(req: Request) {
  try {
    const { fromCity, toCity, days, interests, history, previousOptions } = await req.json();
    const daysCount = Math.max(1, Math.min(7, parseInt(days) || 3));
    const isRefinement = history && history.length > 0 && previousOptions;

    const apiKey = process.env.NVIDIA_API_KEY;
    const isMock = !apiKey || apiKey.includes("your-nvidia-key");

    if (isMock) {
      await new Promise((res) => setTimeout(res, 800));

      const source = getCoords(fromCity);
      const dest = getCoords(toCity);

      // We will generate 3 separate options:
      // Option A: Classic Highlights
      // Option B: Hidden Treasures & Local Eats
      // Option C: Adventure & Cultural Immersion

      const generateOption = (themeName: string, spotOffset: number, costMultiplier: number) => {
        const waypoints = [];

        // Start waypoint
        waypoints.push({
          day: 1,
          time: "08:00 AM",
          locationName: `${fromCity} Airport`,
          latitude: source.lat,
          longitude: source.lng,
          activity: `Boarding call: departure flight from ${fromCity} to ${toCity} for ${themeName} tour`,
          cost: Math.round((4000 + Math.abs(toCity.length * 150)) * costMultiplier),
          status: "pending",
        });

        for (let d = 1; d <= daysCount; d++) {
          const idx1 = (spotOffset + (d - 1) * 2) % dest.spots.length;
          const idx2 = (spotOffset + (d - 1) * 2 + 1) % dest.spots.length;

          waypoints.push({
            day: d,
            time: "10:30 AM",
            locationName: dest.spots[idx1],
            latitude: dest.lat + (d * 0.015 - 0.02) + (spotOffset * 0.005),
            longitude: dest.lng + (d * 0.012 - 0.025) - (spotOffset * 0.005),
            activity: `Morning attraction: Guided tour of ${dest.spots[idx1]} themed around ${interests || "local hotspots"}.`,
            cost: Math.round((180 + idx1 * 30) * costMultiplier),
            status: "pending",
          });

          waypoints.push({
            day: d,
            time: "03:30 PM",
            locationName: dest.spots[idx2],
            latitude: dest.lat - (d * 0.012 - 0.025) - (spotOffset * 0.005),
            longitude: dest.lng - (d * 0.015 - 0.02) + (spotOffset * 0.005),
            activity: `Afternoon tour: Leisure walk and local experiences at ${dest.spots[idx2]}.`,
            cost: Math.round((220 + idx2 * 40) * costMultiplier),
            status: "pending",
          });
        }

        waypoints.push({
          day: daysCount,
          time: "08:00 PM",
          locationName: `${themeName} Preferred Lodging, ${toCity}`,
          latitude: dest.lat + (spotOffset * 0.008),
          longitude: dest.lng - (spotOffset * 0.008),
          activity: `Arrive at stay and check in for final rest`,
          cost: Math.round(1100 * daysCount * costMultiplier),
          status: "pending",
        });

        return waypoints;
      };

      return NextResponse.json({
        success: true,
        isMock: true,
        optionA: {
          title: `Option A: Classic ${toCity} Discovery`,
          description: `Enjoy the essential landmarks, museums, and historical hotspots of ${toCity}.`,
          waypoints: generateOption("Classic Heritage Hotel", 0, 1.0),
        },
        optionB: {
          title: `Option B: Hidden ${toCity} Secrets`,
          description: `Step off the beaten path to explore local neighborhoods, cozy cafes, and secret views of ${toCity}.`,
          waypoints: generateOption("Boutique Townhouse", 2, 0.85),
        },
        optionC: {
          title: `Option C: ${toCity} Active Explorer`,
          description: `An immersive itinerary packed with city activities, culinary tours, and high-energy experiences.`,
          waypoints: generateOption("Modern Hub Stay", 4, 1.2),
        },
      });
    }

    const openai = new OpenAI({
      apiKey: apiKey,
      baseURL: "https://integrate.api.nvidia.com/v1",
    });

    const baseSystemPrompt = `You are a senior travel advisor. You must output only a valid, strictly formatted JSON object containing three distinct travel plan options (optionA, optionB, optionC) for the route requested.
Do not include any Markdown wrap like \`\`\`json or trailing conversational text. The entire string must be JSON-parseable.

The returned JSON structure must strictly look like this:
{
  "optionA": {
    "title": "Classic Itinerary Title",
    "description": "Short description of the classic highlights",
    "waypoints": [
      {
        "day": number,
        "time": "HH:MM AM/PM",
        "locationName": "Attraction Name",
        "latitude": number,
        "longitude": number,
        "activity": "Detailed activity description",
        "cost": number,
        "status": "pending"
      }
    ]
  },
  "optionB": {
    "title": "Local Secrets & Food Title",
    "description": "Short description of local secrets/food trail theme",
    "waypoints": [...]
  },
  "optionC": {
    "title": "Adventure & Culture Title",
    "description": "Short description of active/adventure/culture theme",
    "waypoints": [...]
  }
}`;

    const systemPrompt = isRefinement
      ? `${baseSystemPrompt}\n\nYou are refining an existing set of options based on the user's latest feedback. Maintain the JSON structure and valid coordinates.`
      : baseSystemPrompt;

    let messages: any[] = [
      {
        role: "system",
        content: systemPrompt,
      }
    ];

    if (isRefinement) {
      // Pass the previous conversation
      for (const msg of history) {
        messages.push({
          role: msg.sender === "bot" ? "assistant" : "user",
          content: msg.sender === "bot" ? JSON.stringify(msg.options) : msg.text,
        });
      }
      // Add the latest user request with previousOptions context
      messages.push({
        role: "user",
        content: `Refine these options based on my feedback. Ensure realistic coordinates.\n\nCurrent Options: ${JSON.stringify(previousOptions, null, 2)}\n\nMy Feedback/Request: ${interests}`,
      });
    } else {
      messages.push({
        role: "user",
        content: `Generate three ${daysCount}-day itinerary options from ${fromCity} to ${toCity} with the theme: ${interests || "General Exploration"}. Make sure all coordinates are valid numbers and correct for the locations.`,
      });
    }

    const completion = await openai.chat.completions.create({
      model: "meta/llama-3-70b-instruct",
      messages: messages,
      temperature: 0.2,
    });

    const content = completion.choices[0]?.message?.content || "";
    const sanitized = content.replace(/```json/g, "").replace(/```/g, "").trim();
    const data = JSON.parse(sanitized);

    return NextResponse.json({
      success: true,
      isMock: false,
      optionA: data.optionA,
      optionB: data.optionB,
      optionC: data.optionC,
    });
  } catch (error: any) {
    console.error("NVIDIA Multimodal Generator Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate multi-plan options. Using server fallback." },
      { status: 500 }
    );
  }
}
