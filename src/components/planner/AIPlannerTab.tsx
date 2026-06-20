import React, { useState, useEffect } from "react";
import { Send, Map, Calendar, ArrowRight, Clock, MapPin, Coffee, CloudRain, ShieldCheck, CheckCircle2, Loader2, Save, Sparkles } from "lucide-react";
import { useVoyiq, PlannerChatMessage } from "@/lib/VoyiqContext";
import { getAccessToken, insforge } from "@/lib/insforge";

export default function AIPlannerTab() {
  const { currentUser, customers, trips, showToast, setActiveTab, fetchData, plannerState, setPlannerState, generateTrip, retryGeneration, loadTripIntoPlanner, startNewChat } = useVoyiq();
  
  const { planFrom, planTo, planDays, planPromptText, plannerFeed, activeItinerary, saveStatus, tripId, activeTemplate } = plannerState;

  // Checkout state
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"traveller" | "payment" | "confirmation">("traveller");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [paymentDetails, setPaymentDetails] = useState({ name: "", number: "", expiry: "", cvc: "" });
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [showHistoryDropdown, setShowHistoryDropdown] = useState(false);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [planPromptText]);

  // Auto-Save Effect
  useEffect(() => {
    if (!activeItinerary || saveStatus === "Generating...") return;

    const autoSaveDraft = async () => {
      setPlannerState(prev => ({ ...prev, saveStatus: "Saving..." }));
      try {
        const flatWaypoints = activeItinerary.days.flatMap(day => day.primarySchedule.map(wp => ({
          day: day.dayNumber,
          time: wp.arrivalTime,
          locationName: wp.locationName,
          latitude: wp.latitude,
          longitude: wp.longitude,
          activity: wp.description,
          cost: wp.activityCost + wp.entryFee + wp.foodCost,
          status: "pending"
        })));

        const dynamicChatName = `${planDays}-Day Trip to ${planTo}`;

        const draftData = {
          user_id: currentUser?.id || "",
          customer_name: dynamicChatName,
          from_city: planFrom,
          to_city: planTo,
          waypoints: flatWaypoints,
          status: "draft",
          current_milestone_index: 0,
          chat_history: plannerFeed.map(msg => ({
            sender: msg.sender === "bot" ? "system" : msg.sender,
            message: msg.text,
            timestamp: new Date().toISOString(),
          })),
          budget: activeItinerary.tripBudget.total,
          duration: planDays,
          itinerary: activeItinerary,
        };

        if (tripId) {
          await insforge.database.from("trips").update(draftData).eq("id", tripId);
          setPlannerState(prev => ({ ...prev, saveStatus: "Saved", lastSavedAt: new Date().toISOString() }));
        } else {
          const { data } = await insforge.database.from("trips").insert([draftData]).select().single();
          if (data) {
            setPlannerState(prev => ({ ...prev, tripId: data.id, saveStatus: "Saved", lastSavedAt: new Date().toISOString() }));
          }
        }
        fetchData(); // Refresh the Travel Library
      } catch (err) {
        setPlannerState(prev => ({ ...prev, saveStatus: "Unsaved" }));
      }
    };

    const timer = setTimeout(() => {
      autoSaveDraft();
    }, 2000);

    return () => clearTimeout(timer);
  }, [activeItinerary, plannerFeed, planFrom, planTo, planDays, tripId, currentUser, fetchData, setPlannerState, saveStatus]);

  const handlePlannerPromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const queryText = planPromptText.trim();
    if (!queryText) return;
    await generateTrip(queryText);
  };

  const processPayment = async () => {
    setIsProcessingPayment(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    setIsProcessingPayment(false);
    return true; 
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItinerary || !selectedCustomer) return;

    try {
      await processPayment();
      
      const flatWaypoints = activeItinerary.days.flatMap(day => day.primarySchedule.map(wp => ({
        day: day.dayNumber,
        time: wp.arrivalTime,
        locationName: wp.locationName,
        latitude: wp.latitude,
        longitude: wp.longitude,
        activity: wp.description,
        cost: wp.activityCost + wp.entryFee + wp.foodCost,
        status: "pending"
      })));

      const newTripData = {
        user_id: currentUser?.id || "",
        customer_name: selectedCustomer,
        from_city: planFrom,
        to_city: planTo,
        waypoints: flatWaypoints,
        status: "active",
        current_milestone_index: 0,
        chat_history: [
          {
            sender: "system",
            message: `Hello ${selectedCustomer}! Your custom journey from ${planFrom} to ${planTo} is scheduled. Let me know when you arrive at your departure point!`,
            timestamp: new Date().toISOString(),
          }
        ],
        budget: activeItinerary.tripBudget.total,
        duration: planDays,
        itinerary: activeItinerary,
      };

      if (tripId) {
        // If it was a draft, update it to active and attach the customer
        await insforge.database.from("trips").update(newTripData).eq("id", tripId);
      } else {
        await insforge.database.from("trips").insert([newTripData]);
      }
      
      setCheckoutStep("confirmation");
      fetchData();
      showToast("Custom Travel Plan booked successfully!");
    } catch {
      showToast("Payment or booking failed.");
    }
  };

  return (
    <div className="h-[calc(100vh-6rem)] animate-fade-in flex flex-col gap-6">
      
      {/* Top Bar for Route Config & Save Status */}
      <div className="bg-slate-900/60 backdrop-blur-md border border-slate-800 rounded-2xl p-4 flex flex-wrap sm:flex-nowrap items-center gap-4 shrink-0 shadow-sm z-10">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Departure</label>
          <input type="text" value={planFrom} onChange={(e) => setPlannerState(prev => ({...prev, planFrom: e.target.value}))} className="w-full bg-slate-950/50 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-colors" />
        </div>
        <div className="shrink-0 flex items-center justify-center pt-5">
          <ArrowRight className="w-5 h-5 text-slate-500" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Destination</label>
          <input type="text" value={planTo} onChange={(e) => setPlannerState(prev => ({...prev, planTo: e.target.value}))} className="w-full bg-slate-950/50 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-colors" />
        </div>
        <div className="w-24 shrink-0 border-r border-slate-800 pr-4">
          <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">Days</label>
          <input type="number" min="1" max="14" value={planDays} onChange={(e) => setPlannerState(prev => ({...prev, planDays: parseInt(e.target.value) || 3}))} className="w-full bg-slate-950/50 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-colors" />
        </div>
        <div className="w-32 shrink-0 flex items-center justify-center pt-2">
          {saveStatus === "Generating..." && (
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1.5 text-purple-400 text-xs font-semibold bg-purple-500/10 px-3 py-1.5 rounded-lg border border-purple-500/20">
                <Loader2 className="w-3 h-3 animate-spin" /> Generating...
              </div>
            </div>
          )}
          {saveStatus === "Saving..." && (
            <div className="flex items-center gap-1.5 text-blue-400 text-xs font-semibold bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-500/20">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving...
            </div>
          )}
          {saveStatus === "Saved" && (
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
              <CheckCircle2 className="w-3 h-3" /> Saved
            </div>
          )}
          {saveStatus === "Unsaved" && (
            <div className="flex items-center gap-1.5 text-orange-400 text-xs font-semibold bg-orange-500/10 px-3 py-1.5 rounded-lg border border-orange-500/20">
              <Save className="w-3 h-3" /> Unsaved changes
            </div>
          )}
        </div>
      </div>

      {/* 3 Panel Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
        
        {/* Panel 1: Conversational AI (Left) */}
        <div className="lg:col-span-3 flex flex-col bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl overflow-visible shadow-xl min-h-[400px]">
          <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0 flex justify-between items-center relative rounded-t-3xl">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-100">Assistant</h3>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={startNewChat} className="bg-blue-600 hover:bg-blue-500 text-xs text-white px-3 py-1.5 rounded-lg transition-colors shadow-sm font-bold whitespace-nowrap flex items-center gap-1">
                + New Trip
              </button>
              <button onClick={() => setShowHistoryDropdown(!showHistoryDropdown)} className="bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 px-3 py-1.5 rounded-lg transition-colors border border-slate-700 font-bold relative whitespace-nowrap">
                History
              </button>
            </div>
            
            {showHistoryDropdown && (
              <div className="absolute top-full right-5 mt-2 w-64 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 flex flex-col max-h-80">
                <div className="p-3 border-b border-slate-800 bg-slate-950/50 rounded-t-xl shrink-0">
                  <h4 className="text-xs font-bold text-slate-300">Recent Trips</h4>
                </div>
                <div className="flex-1 overflow-y-auto p-2 custom-scrollbar rounded-b-xl">
                  {trips.filter(t => t.status === "draft" || t.status === "generating").length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No recent chats.</p>
                  ) : (
                    trips.filter(t => t.status === "draft" || t.status === "generating").map(trip => (
                      <button
                        key={trip.id}
                        onClick={() => { loadTripIntoPlanner(trip); setShowHistoryDropdown(false); }}
                        className={`w-full text-left p-2 rounded-lg transition-colors border mb-1 ${tripId === trip.id ? 'bg-slate-800/80 border-slate-700' : 'bg-transparent border-transparent hover:bg-slate-800/50 hover:border-slate-700'}`}
                      >
                        <p className="text-[11px] font-bold text-slate-200 truncate">{trip.customerName}</p>
                        <p className="text-[10px] text-slate-400 truncate">{trip.duration} Days in {trip.toCity}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
            {plannerFeed.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm ${msg.sender === "user" ? "bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-tr-none" : "bg-slate-950/80 border border-slate-800 text-slate-300 rounded-tl-none"}`}>
                  <p>{msg.text}</p>
                </div>
              </div>
            ))}
            {saveStatus === "Generating..." && (
              <div className="flex items-center gap-2 text-xs text-blue-400 font-semibold bg-blue-500/10 px-4 py-3 rounded-2xl rounded-tl-none w-fit border border-blue-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping"></span>
                Crafting premium itinerary...
              </div>
            )}
          </div>

          <form onSubmit={handlePlannerPromptSubmit} className="p-4 border-t border-slate-800 bg-slate-950/80 shrink-0">
            {activeTemplate && (
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-md flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" /> Template: {activeTemplate.name}
                </span>
                <button 
                  type="button" 
                  onClick={() => setPlannerState(prev => ({...prev, activeTemplate: null, planPromptText: ''}))}
                  className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
                >
                  Clear
                </button>
              </div>
            )}
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={planPromptText}
                onChange={(e) => setPlannerState(prev => ({...prev, planPromptText: e.target.value}))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (planPromptText.trim() && saveStatus !== "Generating...") {
                      handlePlannerPromptSubmit(e as any);
                    }
                  }
                }}
                placeholder="Ask for museums, food, hikes..."
                disabled={saveStatus === "Generating..."}
                rows={1}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-4 pr-12 py-3 text-xs text-slate-100 focus:outline-none focus:border-blue-500 transition-colors shadow-inner disabled:opacity-50 resize-none custom-scrollbar overflow-y-auto leading-relaxed"
                style={{ minHeight: "42px", maxHeight: "150px" }}
              />
              <button
                type="submit"
                disabled={saveStatus === "Generating..." || !planPromptText.trim()}
                className="absolute right-1.5 bottom-1.5 w-8 h-8 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 transition-colors text-white rounded-lg flex items-center justify-center shadow-md"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Panel 2: Dynamic Itinerary (Center) */}
        <div className="lg:col-span-6 bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl overflow-hidden shadow-xl flex flex-col min-h-[400px]">
          <div className="px-6 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Day-by-Day Itinerary
            </h3>
            <div className="flex items-center gap-3">
              <span className="text-[10px] bg-blue-600/20 text-blue-400 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider border border-blue-500/20">Gemini Pro</span>
              {activeItinerary && (
                <span className="text-xs text-slate-400 font-medium">{activeItinerary.days.length} Days Planned</span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            {!activeItinerary ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
                <Map className="w-12 h-12 mb-4 opacity-20" />
                <p className="text-sm font-semibold text-slate-300">No itinerary generated yet</p>
                <p className="text-xs mt-1 max-w-sm">Use the AI Travel Assistant to generate a comprehensive daily plan tailored to your preferences.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {activeItinerary.days.map((day, idx) => (
                  <div key={idx} className="relative">
                    {/* Timeline Line */}
                    <div className="absolute left-6 top-8 bottom-0 w-0.5 bg-slate-800"></div>
                    
                    <div className="flex items-center gap-4 mb-4 relative z-10">
                      <div className="w-12 h-12 rounded-full bg-blue-600/20 text-blue-400 font-bold flex items-center justify-center border-4 border-slate-950 shrink-0">
                        D{day.dayNumber}
                      </div>
                      <div className="bg-slate-950/80 border border-slate-800 px-4 py-2 rounded-xl flex-1 shadow-sm">
                        <p className="text-xs text-slate-300 font-medium">{day.dailySummary}</p>
                      </div>
                    </div>

                    <div className="pl-16 space-y-4">
                      {day.primarySchedule.map((wp, wpIdx) => (
                        <div key={wpIdx} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 hover:border-slate-700 transition-colors group">
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="text-sm font-bold text-slate-200 group-hover:text-blue-400 transition-colors">{wp.locationName}</h4>
                            <span className="text-[10px] font-bold text-blue-400 bg-blue-600/10 px-2 py-0.5 rounded-md border border-blue-500/20 shrink-0 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {wp.arrivalTime}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mb-3 leading-relaxed">{wp.description}</p>
                          
                          <div className="flex flex-wrap gap-3 pt-3 border-t border-slate-800/50">
                            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                              <MapPin className="w-3 h-3" /> {wp.recommendedDuration}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                              Rs. {wp.activityCost + wp.entryFee + wp.foodCost}
                            </div>
                            {wp.tips && (
                              <div className="w-full text-[10px] text-orange-300/80 italic mt-1">
                                Tip: {wp.tips}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Panel 3: Trip Summary & Checkout (Right) */}
        <div className="lg:col-span-3 flex flex-col bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl overflow-hidden shadow-xl min-h-[400px]">
          <div className="px-5 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0 flex justify-between items-center">
            <h3 className="text-sm font-bold text-slate-100">Trip Overview</h3>
          </div>
          
          <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
            {!activeItinerary ? (
              <div className="h-full flex items-center justify-center text-center text-slate-500">
                <p className="text-xs">Summary details will appear here.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Visual Image Banner Placeholder */}
                <div className="h-32 rounded-xl bg-slate-800 overflow-hidden relative shadow-inner">
                  <div className="absolute inset-0 bg-cover bg-center opacity-50 mix-blend-overlay" style={{ backgroundImage: `url('https://source.unsplash.com/800x400/?${encodeURIComponent(planTo)},landmark')` }}></div>
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent"></div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <p className="text-lg font-bold truncate tracking-tight">{planTo}</p>
                    <p className="text-[10px] font-medium opacity-80 uppercase tracking-wider">{planDays} Days • {activeItinerary.bestTimeToVisit}</p>
                  </div>
                </div>

                {/* Trust & Professionalism details */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl flex flex-col items-center justify-center text-center">
                    <CloudRain className="w-5 h-5 text-sky-400 mb-1" />
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">Weather</span>
                    <span className="text-xs font-bold text-slate-200 mt-0.5">Check Local</span>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl flex flex-col items-center justify-center text-center">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 mb-1" />
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">Confidence</span>
                    <span className="text-xs font-bold text-slate-200 mt-0.5">High Match</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2">Estimated Costs</h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-center"><span className="text-slate-400">Hotels</span><span className="font-semibold text-slate-200">Rs. {activeItinerary.tripBudget.accommodation}</span></div>
                    <div className="flex justify-between items-center"><span className="text-slate-400">Transport</span><span className="font-semibold text-slate-200">Rs. {activeItinerary.tripBudget.transportation}</span></div>
                    <div className="flex justify-between items-center"><span className="text-slate-400">Food</span><span className="font-semibold text-slate-200">Rs. {activeItinerary.tripBudget.food}</span></div>
                    <div className="flex justify-between items-center"><span className="text-slate-400">Activities</span><span className="font-semibold text-slate-200">Rs. {activeItinerary.tripBudget.activity}</span></div>
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-sm">
                    <span className="font-bold text-slate-200">Total</span>
                    <span className="font-extrabold text-emerald-400">Rs. {activeItinerary.tripBudget.total}</span>
                  </div>
                </div>

                <div className="space-y-3">
                   <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-1"><Coffee className="w-3.5 h-3.5" /> Highlight Info</h4>
                   <p className="text-[11px] text-slate-400 leading-relaxed bg-slate-950/40 p-3 rounded-xl border border-slate-800/50">{activeItinerary.travelNotes}</p>
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-800 bg-slate-950/80 shrink-0 space-y-3">
            <button 
              disabled={!activeItinerary}
              onClick={() => setShowCheckoutModal(true)}
              className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-bold text-xs py-3 rounded-xl transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)] disabled:shadow-none"
            >
              Book & Checkout
            </button>
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center shrink-0 bg-slate-900/50">
              <h2 className="text-lg font-bold text-slate-100">
                {checkoutStep === "traveller" ? "Step 1: Select Traveller" : checkoutStep === "payment" ? "Step 2: Payment" : "Booking Confirmed"}
              </h2>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-slate-950/30">
              {checkoutStep === "traveller" && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-2">Select Traveller Profile</label>
                    <select
                      value={selectedCustomer}
                      onChange={(e) => setSelectedCustomer(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                    >
                      <option value="">-- Choose a Traveller --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.customerName}>{c.customerName} ({c.email})</option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={() => {
                      if (!selectedCustomer) return showToast("Select a traveller.");
                      setCheckoutStep("payment");
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-500 transition-colors text-white font-bold rounded-xl py-3 text-sm"
                  >
                    Proceed to Payment
                  </button>
                  <button onClick={() => setShowCheckoutModal(false)} className="w-full text-slate-500 text-xs py-2 hover:text-slate-300">Cancel</button>
                </div>
              )}

              {checkoutStep === "payment" && (
                <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 mb-4 shadow-inner flex justify-between items-center">
                    <div>
                      <p className="text-xs text-slate-400">Total Booking Cost</p>
                      <p className="text-2xl font-bold text-emerald-400">Rs. {activeItinerary?.tripBudget.total}</p>
                    </div>
                    <ShieldCheck className="w-8 h-8 text-emerald-500/20" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Name on Card</label>
                    <input type="text" required placeholder="John Doe" value={paymentDetails.name} onChange={(e) => setPaymentDetails({...paymentDetails, name: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1.5">Card Number</label>
                    <input type="text" required placeholder="4242 4242 4242 4242" value={paymentDetails.number} onChange={(e) => setPaymentDetails({...paymentDetails, number: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">Expiry Date</label>
                      <input type="text" required placeholder="MM/YY" value={paymentDetails.expiry} onChange={(e) => setPaymentDetails({...paymentDetails, expiry: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-400 mb-1.5">CVC</label>
                      <input type="text" required placeholder="123" value={paymentDetails.cvc} onChange={(e) => setPaymentDetails({...paymentDetails, cvc: e.target.value})} className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500" />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={isProcessingPayment}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 transition-colors text-white font-bold rounded-xl py-3 mt-4 shadow-lg text-sm"
                  >
                    {isProcessingPayment ? "Processing..." : "Pay & Confirm Booking"}
                  </button>
                  <button type="button" onClick={() => setCheckoutStep("traveller")} className="w-full text-slate-500 text-xs mt-2 py-2 hover:text-slate-300">Back</button>
                </form>
              )}

              {checkoutStep === "confirmation" && (
                <div className="text-center space-y-4 py-8">
                  <div className="inline-flex items-center justify-center w-20 h-20 bg-emerald-500/20 text-emerald-400 rounded-full mb-2 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                    <ShieldCheck className="w-10 h-10" />
                  </div>
                  <h3 className="text-2xl font-bold text-slate-100">Booking Confirmed!</h3>
                  <p className="text-sm text-slate-400 max-w-xs mx-auto">Your premium trip has been booked and moved to your Active Tracker.</p>
                  <button
                    onClick={() => {
                      setShowCheckoutModal(false);
                      setPlannerState(prev => ({...prev, tripId: null})); // Clear planner tripId on checkout
                      setActiveTab("tracker");
                    }}
                    className="w-full bg-blue-600 hover:bg-blue-500 transition-colors text-white font-bold rounded-xl py-3 mt-4 text-sm"
                  >
                    Go to Journey Tracker
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
