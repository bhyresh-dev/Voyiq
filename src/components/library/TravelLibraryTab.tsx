import React, { useState } from "react";
import { Search, Filter, Calendar, MapPin, MoreVertical, Copy, Share2, Download, Trash2, Navigation, Edit2, Archive } from "lucide-react";
import { useVoyiq, Trip } from "@/lib/VoyiqContext";
import { insforge } from "@/lib/insforge";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function TravelLibraryTab() {
  const { trips, setActiveTab, setActiveTrip, loadTripIntoPlanner, fetchData, showToast } = useVoyiq();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCollection, setActiveCollection] = useState("All Trips");
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Modals state
  const [renameModalTrip, setRenameModalTrip] = useState<Trip | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [deleteModalTrip, setDeleteModalTrip] = useState<Trip | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-dropdown]')) {
        setOpenDropdownId(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdownId(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const collections = ["All Trips", "Drafts", "Planned", "Active", "Completed", "Archived"];

  const filteredTrips = trips.filter(t => {
    if (activeCollection === "Drafts" && t.status !== "draft") return false;
    if (activeCollection === "Planned" && t.status !== "planned" && t.status !== "booked") return false;
    if (activeCollection === "Active" && t.status !== "active") return false;
    if (activeCollection === "Completed" && t.status !== "completed") return false;
    if (activeCollection === "Archived" && t.status !== "archived") return false;
    if (searchQuery && !t.toCity.toLowerCase().includes(searchQuery.toLowerCase()) && !t.customerName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const getStatusColor = (status: Trip["status"]) => {
    switch (status) {
      case "completed": return "bg-purple-500/10 text-purple-400 border-purple-500/20";
      case "archived": return "bg-slate-700/10 text-slate-500 border-slate-700/20";
      case "active": return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "draft": return "bg-slate-500/10 text-slate-400 border-slate-500/20";
      case "planned":
      case "booked": return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      default: return "bg-blue-500/10 text-blue-400 border-blue-500/20";
    }
  };

  const handleOpenTrip = (trip: Trip) => {
    if (trip.status === "draft") {
      loadTripIntoPlanner(trip);
      setActiveTab("planner");
    } else {
      setActiveTrip(trip);
      setActiveTab("tracker");
    }
  };

  // Action Handlers
  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameModalTrip || !renameInput.trim()) return;
    setIsProcessing(true);
    try {
      await insforge.database.from("trips").update({ customer_name: renameInput.trim() }).eq("id", renameModalTrip.id);
      showToast("Trip renamed successfully");
      setRenameModalTrip(null);
      fetchData();
    } catch (err) {
      showToast("Failed to rename trip");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModalTrip) return;
    setIsProcessing(true);
    try {
      await insforge.database.from("trips").delete().eq("id", deleteModalTrip.id);
      showToast("Trip deleted permanently");
      setDeleteModalTrip(null);
      fetchData();
    } catch (err) {
      showToast("Failed to delete trip");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleArchive = async (trip: Trip) => {
    setOpenDropdownId(null);
    try {
      await insforge.database.from("trips").update({ status: "archived" }).eq("id", trip.id);
      showToast("Trip archived");
      fetchData();
    } catch (err) {
      showToast("Failed to archive trip");
    }
  };

  const handleShare = (trip: Trip) => {
    setOpenDropdownId(null);
    const link = `${window.location.origin}/trip/${trip.id}`;
    navigator.clipboard.writeText(link);
    showToast("Share link copied to clipboard!");
  };

  const handleExportPDF = (trip: Trip) => {
    setOpenDropdownId(null);
    if (!trip.itinerary) {
      showToast("No itinerary available to export.");
      return;
    }
    try {
      showToast("Generating PDF...");
      const doc = new jsPDF();
      
      // Title
      doc.setFontSize(22);
      doc.text(trip.customerName, 14, 22);
      
      // Subtitle
      doc.setFontSize(14);
      doc.setTextColor(100);
      doc.text(`${trip.duration} Days in ${trip.toCity}`, 14, 32);
      
      // Budget Summary
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text(`Total Budget: Rs. ${trip.itinerary.tripBudget.total}`, 14, 42);
      
      // Generate Itinerary Table
      const tableData = trip.itinerary.days.flatMap(day => 
        day.primarySchedule.map(wp => [
          `Day ${day.dayNumber}`,
          wp.arrivalTime,
          wp.locationName,
          wp.description,
          `Rs. ${wp.activityCost + wp.entryFee + wp.foodCost}`
        ])
      );

      autoTable(doc, {
        startY: 50,
        head: [['Day', 'Time', 'Location', 'Activity', 'Est. Cost']],
        body: tableData,
        theme: 'grid',
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] } // blue-600
      });

      doc.save(`${trip.customerName.replace(/\\s+/g, '_')}_Itinerary.pdf`);
      showToast("PDF Exported Successfully!");
    } catch (err) {
      console.error(err);
      showToast("Failed to generate PDF.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in h-full flex flex-col">
      {/* Utility Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900/40 border border-slate-800 rounded-2xl p-4">
        <div className="flex gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 hide-scrollbar">
          {collections.map(c => (
            <button
              key={c}
              onClick={() => setActiveCollection(c)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeCollection === c ? "bg-slate-100 text-slate-900 shadow-md" : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200"}`}
            >
              {c}
            </button>
          ))}
        </div>
        
        <div className="flex gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search destinations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <button className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-400 hover:text-slate-200 hover:border-slate-600 transition-colors shrink-0">
            <Filter className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto pb-12">
        {filteredTrips.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-12 text-slate-500">
            <MapPin className="w-12 h-12 mb-4 opacity-20" />
            <h3 className="text-lg font-bold text-slate-300 mb-2">No itineraries found</h3>
            <p className="text-sm max-w-sm">You haven't generated any trips for this collection yet. Head over to the AI Planner to build one.</p>
            <button onClick={() => setActiveTab("planner")} className="mt-6 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors">
              Go to AI Planner
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredTrips.map(trip => (
              <div key={trip.id} className="group bg-slate-900/60 border border-slate-800 rounded-3xl overflow-hidden hover:border-slate-700 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1 flex flex-col">
                {/* Image Placeholder with Gradient */}
                <div className="h-40 relative bg-slate-800 overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent z-10"></div>
                  {/* Pseudo-image based on city name hash */}
                  <div className="absolute inset-0 bg-cover bg-center opacity-60 mix-blend-overlay group-hover:scale-105 transition-transform duration-700" 
                       style={{ backgroundImage: `url('https://source.unsplash.com/800x600/?${encodeURIComponent(trip.toCity)},travel')` }}>
                  </div>
                  
                  <div className="absolute top-4 left-4 z-20">
                    <span className={`px-2.5 py-1 rounded-md text-[9px] uppercase font-extrabold tracking-wider border backdrop-blur-md ${getStatusColor(trip.status)}`}>
                      {trip.status}
                    </span>
                  </div>
                  
                  <div className="absolute bottom-4 left-4 right-4 z-20">
                    <h3 className="text-xl font-bold text-white tracking-tight truncate">{trip.toCity}</h3>
                    <p className="text-xs text-slate-300 font-medium flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" /> {trip.fromCity}
                    </p>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-400">For <span className="font-semibold text-slate-200">{trip.customerName}</span></p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> Generated {new Date(trip.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Est. Budget</p>
                      <p className="text-sm font-bold text-emerald-400">Rs. {trip.budget || (trip.waypoints.reduce((acc, wp) => acc + wp.cost, 0))}</p>
                    </div>
                  </div>

                  <div className="mt-auto flex gap-2 pt-4 border-t border-slate-800" data-dropdown>
                    <button onClick={() => handleOpenTrip(trip)} className="flex-1 py-2.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2">
                      {trip.status === "draft" ? "Resume Planning" : <><Navigation className="w-4 h-4" /> {(trip.status === "completed" || trip.status === "archived") ? "View Record" : "Open Tracker"}</>}
                    </button>
                    
                    <div className="relative">
                      <button 
                        onClick={() => setOpenDropdownId(openDropdownId === trip.id ? null : trip.id)}
                        className={`w-10 py-2.5 rounded-xl transition-colors flex items-center justify-center border ${openDropdownId === trip.id ? 'bg-slate-800 border-slate-700 text-white shadow-inner' : 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-800'}`}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === trip.id && (
                        <div className="absolute bottom-full right-0 mb-2 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden transform opacity-100 scale-100 origin-bottom-right transition-all">
                          <div className="flex flex-col p-1.5">
                            {(trip.status === "draft" || trip.status === "completed") && (
                              <>
                                <button onClick={() => { setRenameModalTrip(trip); setRenameInput(trip.customerName); setOpenDropdownId(null); }} className="w-full text-left px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg flex items-center gap-2 transition-colors">
                                  <Edit2 className="w-3.5 h-3.5" /> Rename Trip
                                </button>
                              </>
                            )}
                            <button onClick={() => handleShare(trip)} className="w-full text-left px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg flex items-center gap-2 transition-colors">
                              <Share2 className="w-3.5 h-3.5" /> Share Trip
                            </button>
                            <button onClick={() => handleExportPDF(trip)} className="w-full text-left px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white rounded-lg flex items-center gap-2 transition-colors">
                              <Download className="w-3.5 h-3.5" /> Export PDF
                            </button>
                            {trip.status !== "archived" && (
                              <>
                                <div className="h-px bg-slate-800 my-1 mx-2" />
                                <button onClick={() => handleArchive(trip)} className="w-full text-left px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white rounded-lg flex items-center gap-2 transition-colors">
                                  <Archive className="w-3.5 h-3.5" /> Archive Trip
                                </button>
                              </>
                            )}
                            <div className="h-px bg-slate-800 my-1 mx-2" />
                            <button onClick={() => { setDeleteModalTrip(trip); setOpenDropdownId(null); }} className="w-full text-left px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-lg flex items-center gap-2 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" /> Delete Trip
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rename Modal */}
      {renameModalTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center shrink-0 bg-slate-900/50">
              <h2 className="text-lg font-bold text-slate-100">Rename Trip</h2>
            </div>
            <form onSubmit={handleRename} className="p-6">
              <label className="block text-xs font-semibold text-slate-400 mb-2">Trip Name</label>
              <input
                type="text"
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                autoFocus
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500 mb-6"
                placeholder="e.g., Summer in Paris"
              />
              <div className="flex gap-3">
                <button type="button" onClick={() => setRenameModalTrip(null)} className="flex-1 text-slate-300 bg-slate-800 hover:bg-slate-700 font-bold rounded-xl py-3 text-sm transition-colors">Cancel</button>
                <button type="submit" disabled={isProcessing || !renameInput.trim()} className="flex-1 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:text-slate-400 transition-colors text-white font-bold rounded-xl py-3 text-sm shadow-md">
                  {isProcessing ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-red-900/30 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-red-900/30 flex justify-between items-center shrink-0 bg-red-950/20">
              <h2 className="text-lg font-bold text-red-400 flex items-center gap-2"><Trash2 className="w-5 h-5" /> Delete Trip</h2>
            </div>
            <div className="p-6">
              <p className="text-sm text-slate-300 mb-6 leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-slate-100">{deleteModalTrip.customerName}</strong>? This action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setDeleteModalTrip(null)} className="flex-1 text-slate-300 bg-slate-800 hover:bg-slate-700 font-bold rounded-xl py-3 text-sm transition-colors">Cancel</button>
                <button onClick={handleDelete} disabled={isProcessing} className="flex-1 bg-red-600 hover:bg-red-500 disabled:bg-red-800 disabled:text-slate-400 transition-colors text-white font-bold rounded-xl py-3 text-sm shadow-md">
                  {isProcessing ? "Deleting..." : "Yes, Delete Trip"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
