"use client";

import React, { useState, useEffect } from "react";
import { Send, Map as MapIcon, CheckCircle, Navigation, Calendar, MapPin } from "lucide-react";
import { useVoyiq, Trip } from "@/lib/VoyiqContext";
import dynamic from "next/dynamic";
const MapComponent = dynamic(() => import("@/components/MapComponent"), { ssr: false });
import { insforge } from "@/lib/insforge";

export default function JourneyTrackerTab() {
  const { trips, activeTrip, setActiveTrip, fetchData, setActiveTab } = useVoyiq();

  const [chatInput, setChatInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [startsInDays, setStartsInDays] = useState<number | null>(null);

  useEffect(() => {
    setStartsInDays(Math.max(1, Math.floor(Math.random() * 20)));
  }, []);

  // Auto-select active trip if none is selected
  useEffect(() => {
    if (!activeTrip) {
      const active = trips.find(t => t.status === "active");
      if (active) setActiveTrip(active);
    }
  }, [activeTrip, trips, setActiveTrip]);

  const handleMarkAsCompleted = async (trip: Trip) => {
    try {
      setActiveTrip({ ...trip, status: "completed" });
      await insforge.database.from("trips").update({ status: "completed" }).eq("id", trip.id);
      fetchData();
    } catch {
      console.error("Failed to mark trip as completed");
    }
  };

  const handleActivateTrip = async (trip: Trip) => {
    try {
      setActiveTrip({ ...trip, status: "active" });
      await insforge.database.from("trips").update({ status: "active" }).eq("id", trip.id);
      fetchData();
    } catch {
      console.error("Failed to activate trip");
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isProcessing || !activeTrip) return;

    const newMessage = { sender: "user" as const, message: chatInput.trim(), timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    const updatedHistory = [...(activeTrip.chatHistory || []), newMessage];

    // Optimistic update
    setActiveTrip({ ...activeTrip, chatHistory: updatedHistory });
    setChatInput("");
    setIsProcessing(true);

    try {
      const response = await fetch("/api/generate-trip", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: activeTrip.id,
          message: newMessage.message,
          action: "chat"
        }),
      });
      const result = await response.json();

      if (result.success) {
        const botResponse = { sender: "system" as const, message: result.reply, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
        const finalHistory = [...updatedHistory, botResponse];
        setActiveTrip({ ...activeTrip, chatHistory: finalHistory });
        await insforge.database.from("trips").update({ chat_history: finalHistory }).eq("id", activeTrip.id);
      }
    } catch {
      console.error("Chat error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMilestoneComplete = async (index: number) => {
    if (!activeTrip || index !== activeTrip.currentMilestoneIndex) return;
    try {
      const newIndex = index + 1;
      const isCompleted = newIndex >= activeTrip.waypoints.length;

      const updatedStatus = isCompleted ? "completed" : "active";

      setActiveTrip({
        ...activeTrip,
        currentMilestoneIndex: newIndex,
        status: updatedStatus
      });

      await insforge.database.from("trips").update({
        current_milestone_index: newIndex,
        status: updatedStatus
      }).eq("id", activeTrip.id);

      fetchData();
    } catch {
      console.error("Failed to update milestone");
    }
  };

  // State 1: Historical Record (Completed or Archived)
  if (activeTrip && (activeTrip.status === "completed" || activeTrip.status === "archived")) {
    return (
      <div className="h-[calc(100vh-6rem)] animate-fade-in flex flex-col gap-6 relative">
        <button onClick={() => setActiveTrip(null)} className="absolute -top-10 left-0 text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1 z-20">
          &larr; Back to Trips
        </button>
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 lg:p-10 shadow-xl overflow-y-auto custom-scrollbar h-full">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-3xl font-bold text-slate-100">{activeTrip.toCity}</h2>
              <p className="text-slate-400 mt-2">Historical Record • Trip Completed</p>
            </div>
            <div className="w-16 h-16 bg-purple-500/20 rounded-2xl flex items-center justify-center border border-purple-500/30">
              <CheckCircle className="w-8 h-8 text-purple-400" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Total Distance</p>
              <p className="text-xl font-bold text-slate-200">{activeTrip.waypoints.length * 15} km</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Final Budget</p>
              <p className="text-xl font-bold text-slate-200">Rs. {activeTrip.budget}</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">Destinations</p>
              <p className="text-xl font-bold text-slate-200">{activeTrip.waypoints.length} Visited</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <h3 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2"><MapPin className="w-5 h-5 text-purple-400" /> Places Visited</h3>
              <div className="space-y-3">
                {activeTrip.waypoints.map((wp, i) => (
                  <div key={i} className="flex justify-between items-center bg-slate-900 border border-slate-800 p-4 rounded-xl">
                    <div>
                      <p className="text-sm font-bold text-slate-200">{wp.locationName}</p>
                      <p className="text-xs text-slate-500">{wp.activity}</p>
                    </div>
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-200 mb-4 flex items-center gap-2"><CheckCircle className="w-5 h-5 text-purple-400" /> Trip Memories</h3>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 h-64 flex flex-col items-center justify-center text-center">
                <MapIcon className="w-10 h-10 text-slate-700 mb-4" />
                <p className="text-slate-500 text-sm">Notes and memories from this trip will be displayed here.<br />(Coming soon)</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // State 2: Empty or Upcoming Selection State
  if (!activeTrip || activeTrip.status === "planned" || activeTrip.status === "booked" || activeTrip.status === "draft") {
    const upcomingTrip = activeTrip && activeTrip.status !== "draft" ? activeTrip : trips.find(t => t.status === "planned" || t.status === "booked");

    if (!upcomingTrip || upcomingTrip.status === "draft") {
      return (
        <div className="h-[calc(100vh-6rem)] flex flex-col items-center justify-center text-center p-12 bg-slate-900/40 border border-slate-800 rounded-3xl shadow-xl animate-fade-in">
          <Navigation className="w-16 h-16 mb-6 text-slate-700" />
          <h3 className="text-2xl font-bold text-slate-200 mb-3">No Active Journeys</h3>
          <p className="text-slate-400 max-w-md mb-8">You don&apos;t have any ongoing or upcoming trips right now. Head over to the Planner to craft your next adventure.</p>
          <div className="flex gap-4">
            <button onClick={() => setActiveTab("planner")} className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-3 rounded-xl transition-colors shadow-lg">Start Planning</button>
            <button onClick={() => setActiveTab("library")} className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-6 py-3 rounded-xl transition-colors border border-slate-700">Open Library</button>
          </div>
        </div>
      );
    }

    return (
      <div className="h-[calc(100vh-6rem)] flex flex-col items-center justify-center p-6 animate-fade-in relative">
        <button onClick={() => setActiveTrip(null)} className="absolute -top-12 left-0 text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1 z-20">
          &larr; Back to Trips
        </button>
        <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-8 max-w-lg w-full shadow-2xl text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-blue-500 to-emerald-400"></div>
          <Calendar className="w-12 h-12 text-blue-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Upcoming Trip</h2>
          <p className="text-sm text-slate-400 mb-6">{upcomingTrip.fromCity} to {upcomingTrip.toCity}</p>

          <div className="bg-slate-950 rounded-2xl p-6 mb-8 border border-slate-800">
            <div className="text-4xl font-extrabold text-white mb-1">{startsInDays || 1} Days</div>
            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest">Until Departure</div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button onClick={() => setActiveTab("library")} className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-sm font-bold transition-colors">Open Library</button>
            <button onClick={() => handleActivateTrip(upcomingTrip)} className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold transition-colors shadow-lg shadow-blue-500/20">Activate Journey</button>
          </div>
        </div>
      </div>
    );
  }

  // State 3: Active Live Tracking State (activeTrip.status === "active")
  return (
    <div className="h-[calc(100vh-6rem)] animate-fade-in flex flex-col lg:grid lg:grid-cols-12 gap-6 relative">
      <button onClick={() => setActiveTrip(null)} className="absolute -top-12 left-0 text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1 z-20">
        &larr; Back to Trips
      </button>

      {/* Map Area (Takes most space) */}
      <div className="h-64 shrink-0 lg:h-full lg:col-span-8 bg-slate-900/40 border border-slate-800 rounded-3xl overflow-hidden shadow-xl flex flex-col relative z-0">
        <div className="absolute top-4 left-4 z-[400] bg-slate-900/80 backdrop-blur-md border border-slate-700/80 p-3 rounded-xl shadow-lg">
          <h3 className="text-sm font-bold text-slate-100">{activeTrip.fromCity} to {activeTrip.toCity}</h3>
          <p className="text-[10px] text-slate-400 mt-1 uppercase font-semibold tracking-wider">Milestone {activeTrip.currentMilestoneIndex} of {activeTrip.waypoints.length}</p>
        </div>
        <div className="flex-1 w-full h-full">
          <MapComponent
            waypoints={activeTrip.waypoints}
            activeIndex={activeTrip.currentMilestoneIndex}
          />
        </div>
      </div>

      {/* Sidebar: Timeline & Chat */}
      <div className="flex-1 lg:col-span-4 flex flex-col gap-6 min-h-0 z-10 overflow-hidden">

        {/* Timeline */}
        <div className="bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl overflow-hidden shadow-xl flex-1 flex flex-col min-h-0">
          <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <MapIcon className="w-4 h-4 text-emerald-400" />
              Journey Progress
            </h3>
            <button onClick={() => handleMarkAsCompleted(activeTrip)} className="text-[10px] uppercase font-bold tracking-wider text-slate-400 hover:text-purple-400 transition-colors border border-slate-700 hover:border-purple-500/50 px-2 py-1 rounded-md">
              End Trip
            </button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-5">
            <div className="space-y-6">
              {activeTrip.waypoints.map((wp, idx) => {
                const isPast = idx < activeTrip.currentMilestoneIndex;
                const isCurrent = idx === activeTrip.currentMilestoneIndex;
                return (
                  <div key={idx} className="relative flex gap-4">
                    <div className="absolute left-[11px] top-6 bottom-[-24px] w-0.5 bg-slate-800 last:hidden"></div>
                    <div className="relative z-10 shrink-0 mt-1">
                      {isPast ? (
                        <CheckCircle className="w-6 h-6 text-emerald-400 bg-slate-900 rounded-full" />
                      ) : isCurrent ? (
                        <div className="w-6 h-6 rounded-full border-2 border-blue-500 bg-slate-900 flex items-center justify-center">
                          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                        </div>
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 border-slate-700 bg-slate-900"></div>
                      )}
                    </div>
                    <div className={`flex-1 ${isPast ? "opacity-50" : ""}`}>
                      <h4 className={`text-sm font-bold ${isCurrent ? "text-blue-400" : "text-slate-200"}`}>{wp.locationName}</h4>
                      <p className="text-xs text-slate-400 mt-1">{wp.activity}</p>
                      {isCurrent && (
                        <button
                          onClick={() => handleMilestoneComplete(idx)}
                          className="mt-3 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 font-bold text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg transition-colors border border-blue-500/30"
                        >
                          Check In & Continue
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chat / Support */}
        <div className="bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl overflow-hidden shadow-xl flex-1 flex flex-col min-h-0">
          <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0">
            <h3 className="text-sm font-bold text-slate-100">Live Support</h3>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
            {activeTrip.chatHistory?.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm ${msg.sender === "user" ? "bg-blue-600 text-white rounded-tr-none" : "bg-slate-800/80 text-slate-300 rounded-tl-none border border-slate-700/50"}`}>
                  <p>{msg.message}</p>
                </div>
                <span className="text-[9px] text-slate-500 mt-1 font-semibold mx-1">{msg.timestamp}</span>
              </div>
            ))}
            {isProcessing && (
              <div className="text-[10px] text-slate-500 font-semibold animate-pulse px-2">Support is typing...</div>
            )}
          </div>
          <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 bg-slate-950/80 shrink-0 relative">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask for updates or changes..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-4 pr-12 py-3 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={isProcessing || !chatInput.trim()}
              className="absolute right-4 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white p-1.5 rounded-lg transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
