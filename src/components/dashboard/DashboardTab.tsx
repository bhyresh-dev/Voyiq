import React from "react";
import { Compass, Users, CheckCircle, MapPin, Sparkles, TrendingUp, Activity } from "lucide-react";
import { useVoyiq } from "@/lib/VoyiqContext";

const QUICK_TEMPLATES = [
  {
    id: "weekend-getaway",
    name: "Weekend Getaway",
    desc: "Pre-configured prompts and settings to instantly generate a weekend getaway itinerary.",
    prompt: "Create a relaxing weekend getaway itinerary. Focus on destinations that can be reached easily from my departure city, include popular attractions, food recommendations, accommodation suggestions, and a balanced schedule for 2-3 days.",
    travelStyle: "balanced",
    duration: "3",
    priority: ["relaxation", "food", "sightseeing"]
  },
  {
    id: "family-vacation",
    name: "Family Vacation",
    desc: "Pre-configured prompts and settings to instantly generate a family vacation itinerary.",
    prompt: "Create a family-friendly vacation itinerary suitable for adults and children. Prioritize safety, comfort, family attractions, good accommodation options, food recommendations, and activities appropriate for all ages.",
    travelStyle: "comfortable",
    duration: "7",
    priority: ["family attractions", "safety", "comfort"]
  },
  {
    id: "solo-exploration",
    name: "Solo Exploration",
    desc: "Pre-configured prompts and settings to instantly generate a solo exploration itinerary.",
    prompt: "Create a solo travel itinerary focused on exploration, local culture, safety, flexibility, hidden gems, local food experiences, and opportunities to discover the destination independently.",
    travelStyle: "flexible",
    duration: "5",
    priority: ["exploration", "culture", "safety"]
  },
  {
    id: "adventure-trip",
    name: "Adventure Trip",
    desc: "Pre-configured prompts and settings to instantly generate an adventure-focused itinerary.",
    prompt: "Create an adventure-focused itinerary including trekking, outdoor activities, nature experiences, adrenaline activities, and unique local experiences.",
    travelStyle: "active",
    duration: "5",
    priority: ["adventure", "outdoors", "thrill"]
  },
  {
    id: "luxury-escape",
    name: "Luxury Escape",
    desc: "Pre-configured prompts and settings to instantly generate a luxury travel itinerary.",
    prompt: "Create a luxury travel itinerary featuring premium hotels, fine dining, exclusive experiences, private tours, wellness activities, and high-end recommendations.",
    travelStyle: "luxury",
    duration: "5",
    priority: ["premium", "dining", "wellness"]
  }
];

export default function DashboardTab() {
  const { customers, trips, setActiveTab, applyTemplate } = useVoyiq();

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Top Hero / Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-slate-900/60 border border-slate-800 p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/10 blur-[100px] rounded-full pointer-events-none -translate-y-1/2 translate-x-1/3"></div>
        <div className="relative z-10 max-w-2xl space-y-4">
          <h3 className="text-3xl font-bold text-slate-100 tracking-tight">Ready to build your next premium itinerary?</h3>
          <p className="text-sm text-slate-400 leading-relaxed max-w-xl">
            Launch the Gemini AI engine to construct daily attraction waypoints, schedules, and custom route estimates. Your personalized travel workspace awaits.
          </p>
          <button
            onClick={() => setActiveTab("planner")}
            className="mt-4 bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 active:scale-95 transition-all text-white font-semibold text-sm px-6 py-3 rounded-xl flex items-center gap-2 shadow-[0_0_20px_rgba(37,99,235,0.4)] border border-blue-400/20"
          >
            <Sparkles className="w-4 h-4" />
            Launch AI Planner
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <article className="bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 relative overflow-hidden group hover:border-slate-700 transition-colors shadow-lg">
          <span className="inline-flex p-3 bg-blue-600/10 text-blue-400 rounded-2xl mb-4 group-hover:scale-110 transition-transform"><Users className="w-6 h-6" /></span>
          <h3 className="text-3xl font-bold text-slate-100">{customers.length}</h3>
          <p className="text-xs text-slate-400 font-semibold mt-1 uppercase tracking-wider">Saved Travelers</p>
          <div className="absolute right-4 bottom-4 text-slate-800/50 group-hover:text-slate-800 transition-colors"><Users className="w-20 h-20" /></div>
        </article>

        <article className="bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 relative overflow-hidden group hover:border-slate-700 transition-colors shadow-lg">
          <span className="inline-flex p-3 bg-emerald-600/10 text-emerald-400 rounded-2xl mb-4 group-hover:scale-110 transition-transform"><Compass className="w-6 h-6" /></span>
          <h3 className="text-3xl font-bold text-slate-100">{trips.length}</h3>
          <p className="text-xs text-slate-400 font-semibold mt-1 uppercase tracking-wider">Generated Itineraries</p>
          <div className="absolute right-4 bottom-4 text-slate-800/50 group-hover:text-slate-800 transition-colors"><Compass className="w-20 h-20" /></div>
        </article>

        <article className="bg-slate-900/40 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-6 relative overflow-hidden group hover:border-slate-700 transition-colors shadow-lg">
          <span className="inline-flex p-3 bg-purple-600/10 text-purple-400 rounded-2xl mb-4 group-hover:scale-110 transition-transform"><CheckCircle className="w-6 h-6" /></span>
          <h3 className="text-3xl font-bold text-slate-100">{trips.filter(t => t.status === "completed").length}</h3>
          <p className="text-xs text-slate-400 font-semibold mt-1 uppercase tracking-wider">Completed Trips</p>
          <div className="absolute right-4 bottom-4 text-slate-800/50 group-hover:text-slate-800 transition-colors"><CheckCircle className="w-20 h-20" /></div>
        </article>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Quick Templates & Trending */}
        <div className="lg:col-span-8 space-y-8">
          <div>
            <div className="flex items-center gap-2 mb-4 px-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <h3 className="text-lg font-bold text-slate-100 tracking-tight">Trending Destinations</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { name: "Tokyo", country: "Japan", bg: "from-rose-500/80 to-orange-500/80" },
                { name: "Paris", country: "France", bg: "from-blue-500/80 to-purple-500/80" },
                { name: "Bali", country: "Indonesia", bg: "from-emerald-500/80 to-teal-500/80" },
                { name: "New York", country: "USA", bg: "from-indigo-500/80 to-blue-500/80" }
              ].map((dest, i) => (
                <div key={i} className="group relative h-40 rounded-2xl overflow-hidden cursor-pointer hover:shadow-xl transition-all">
                  <div className={`absolute inset-0 bg-gradient-to-br ${dest.bg} opacity-40 group-hover:opacity-60 transition-opacity mix-blend-overlay`}></div>
                  <div className="absolute inset-0 bg-slate-900/40 group-hover:bg-slate-900/20 transition-colors"></div>
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="text-[10px] uppercase font-bold text-slate-300 tracking-widest">{dest.country}</p>
                    <p className="text-lg font-extrabold text-white">{dest.name}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-4 px-2">
              <Sparkles className="w-5 h-5 text-blue-400" />
              <h3 className="text-lg font-bold text-slate-100 tracking-tight">Quick Trip Templates</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {QUICK_TEMPLATES.map((template) => (
                <div 
                  key={template.id} 
                  onClick={() => applyTemplate(template)}
                  className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 hover:bg-slate-800/40 cursor-pointer transition-colors group"
                >
                  <h4 className="text-sm font-bold text-slate-200 group-hover:text-blue-400 transition-colors">{template.name}</h4>
                  <p className="text-[11px] text-slate-500 mt-2 line-clamp-2">{template.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Activity Sidebar */}
        <div className="lg:col-span-4 bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col h-full shadow-lg">
          <h3 className="text-sm font-bold text-slate-100 mb-6 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Recent Activity
          </h3>
          {trips.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-500">
              <MapPin className="w-8 h-8 mb-3 opacity-20" />
              <p className="text-xs">No active itineraries.</p>
              <p className="text-[10px] mt-1">Start planning to see activity.</p>
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto pr-2">
              {trips.slice(0, 5).map((trip) => (
                <div key={trip.id} className="relative pl-6 pb-4 border-l border-slate-800/80 last:border-transparent last:pb-0 group">
                  <div className="absolute left-[-5px] top-1 w-2 h-2 rounded-full bg-slate-700 group-hover:bg-blue-400 transition-colors"></div>
                  <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3 hover:border-slate-700 transition-colors cursor-pointer">
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <p className="text-xs font-bold text-slate-200 truncate">{trip.fromCity} → {trip.toCity}</p>
                      <span className={`px-2 py-0.5 rounded-md font-extrabold uppercase text-[8px] shrink-0 ${trip.status === "completed" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}`}>
                        {trip.status}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">For {trip.customerName}</p>
                    <p className="text-[9px] text-slate-600 mt-2">{new Date(trip.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
