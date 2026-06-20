import React, { useState } from "react";
import { Upload, FileText, User, Heart, Coffee, Home, Wallet, Shield } from "lucide-react";
import { useVoyiq, CustomerProfile } from "@/lib/VoyiqContext";
import { getAccessToken, insforge } from "@/lib/insforge";

export default function TravellerProfilesTab() {
  const { customers, currentUser, fetchData, showToast } = useVoyiq();
  
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custDob, setCustDob] = useState("");
  
  // New personalization fields
  const [travelStyle, setTravelStyle] = useState("Balanced");
  const [budgetRange, setBudgetRange] = useState("Standard");
  const [foodPreferences, setFoodPreferences] = useState("No Restrictions");
  const [accommodation, setAccommodation] = useState("4-Star Hotel");
  const [interests, setInterests] = useState("");
  
  // Legacy doc fields
  const [custIdType, setCustIdType] = useState("Passport");
  const [custIdNum, setCustIdNum] = useState("");
  const [custFile, setCustFile] = useState<File | null>(null);
  
  const [uploadingFile, setUploadingFile] = useState(false);

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName || !custEmail) {
      showToast("Name and Email are required.");
      return;
    }

    setUploadingFile(true);
    let uploadedDocumentPath = "";

    try {
      if (custFile) {
        const token = await getAccessToken();
        if (!token) throw new Error("Your session expired. Please sign in again.");
        const formData = new FormData();
        formData.append("document", custFile);
        const uploadResponse = await fetch("/api/generate-trip", {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const uploadResult = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadResult.error || "Document upload failed.");
        uploadedDocumentPath = uploadResult.documentPath;
      }

      const age = custDob ? new Date().getFullYear() - new Date(custDob).getFullYear() : 0;

      const newCust = {
        created_by: currentUser?.id,
        customer_name: custName,
        dob: custDob || new Date().toISOString().split('T')[0],
        phone: custPhone || "N/A",
        email: custEmail,
        id_type: custIdType,
        id_num: custIdNum,
        id_document_path: uploadedDocumentPath,
        travel_style: travelStyle,
        budget_range: budgetRange,
        food_preferences: foodPreferences,
        accommodation_preferences: accommodation,
        interests: interests,
      };
      
      const { data, error } = await insforge.database.from("customers").insert([newCust]).select();
      if (error) throw new Error(`Database error: ${error.message}`);
      console.log("Insert success:", data);
      showToast("Traveler profile saved successfully!");
      setCustName(""); setCustEmail(""); setCustPhone(""); setCustDob("");
      setInterests(""); setCustFile(null);
      
      if (currentUser) void fetchData();
    } catch (error: unknown) {
      console.error(error);
      showToast(error instanceof Error ? error.message : "Failed to save profile.");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleViewDocument = async (documentPath: string) => {
    try {
      const token = await getAccessToken();
      if (!token) throw new Error("Your session expired. Please sign in again.");
      const response = await fetch(`/api/generate-trip?documentPath=${encodeURIComponent(documentPath)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to open document.");
      window.open(result.signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Unable to open document.");
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start animate-fade-in pb-12">
      {/* Left: Form */}
      <div className="xl:col-span-7 bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 space-y-8 shadow-xl">
        <div>
          <h3 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <User className="w-6 h-6 text-blue-400" />
            Create Traveller Profile
          </h3>
          <p className="text-sm text-slate-400 mt-2">Design a personalized travel identity to help the AI generate hyper-tailored itineraries.</p>
        </div>

        <form onSubmit={handleCustomerSubmit} className="space-y-8">
          {/* Section 1: Basic Info */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-300 border-b border-slate-800 pb-2">1. Basic Information</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Full Name *</label>
                <input type="text" value={custName} onChange={(e) => setCustName(e.target.value)} required placeholder="Alex Wander" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Email *</label>
                <input type="email" value={custEmail} onChange={(e) => setCustEmail(e.target.value)} required placeholder="alex@example.com" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-colors" />
              </div>
            </div>
          </div>

          {/* Section 2: Travel Preferences */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-300 border-b border-slate-800 pb-2">2. Travel Preferences (AI Tuning)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1.5"><Heart className="w-3.5 h-3.5 text-rose-400" /> Travel Style</label>
                <select value={travelStyle} onChange={(e) => setTravelStyle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                  <option>Balanced</option><option>Adventure & Active</option><option>Relaxation & Spa</option><option>Culture & History</option><option>Party & Nightlife</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1.5"><Wallet className="w-3.5 h-3.5 text-emerald-400" /> Budget Range</label>
                <select value={budgetRange} onChange={(e) => setBudgetRange(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                  <option>Standard</option><option>Budget / Backpacking</option><option>Premium</option><option>Ultra Luxury</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1.5"><Coffee className="w-3.5 h-3.5 text-orange-400" /> Food Preferences</label>
                <select value={foodPreferences} onChange={(e) => setFoodPreferences(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                  <option>No Restrictions</option><option>Vegetarian</option><option>Vegan</option><option>Halal</option><option>Gluten-Free</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-1.5"><Home className="w-3.5 h-3.5 text-purple-400" /> Accommodation</label>
                <select value={accommodation} onChange={(e) => setAccommodation(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500">
                  <option>4-Star Hotel</option><option>Boutique Hotel</option><option>Hostel</option><option>Resort</option><option>Airbnb / Villa</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Specific Interests or Hobbies</label>
              <textarea value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="e.g. Photography, Scuba Diving, Local Markets..." className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 focus:outline-none focus:border-blue-500 min-h-[80px] resize-none" />
            </div>
          </div>

          {/* Section 3: Identity Verification (Optional) */}
          <div className="space-y-4 opacity-70 focus-within:opacity-100 transition-opacity">
            <h4 className="text-sm font-bold text-slate-300 border-b border-slate-800 pb-2 flex items-center gap-2">
              <Shield className="w-4 h-4 text-slate-500" />
              3. Verification (Optional)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">ID Type</label>
                <select value={custIdType} onChange={(e) => setCustIdType(e.target.value)} className="w-full bg-slate-950/50 border border-slate-800/50 rounded-xl px-4 py-3 text-sm text-slate-300 focus:outline-none focus:border-blue-500">
                  <option>Passport</option><option>National ID</option><option>Driver's License</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Upload Document</label>
                <label className="flex items-center justify-center w-full h-[46px] border border-slate-800/50 border-dashed rounded-xl cursor-pointer bg-slate-950/30 hover:bg-slate-900/60 transition-colors px-4">
                  <div className="flex items-center gap-2 truncate">
                    <Upload className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-xs text-slate-500 truncate">{custFile ? custFile.name : "Select File (PDF/Image)"}</span>
                  </div>
                  <input type="file" className="hidden" onChange={(e) => setCustFile(e.target.files ? e.target.files[0] : null)} />
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={uploadingFile}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:from-slate-800 disabled:to-slate-800 transition-all text-white font-bold rounded-xl py-4 text-sm shadow-[0_0_20px_rgba(37,99,235,0.3)]"
          >
            {uploadingFile ? "Saving Profile..." : "Create Traveller Profile"}
          </button>
        </form>
      </div>

      {/* Right: List */}
      <div className="xl:col-span-5 bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 space-y-6 shadow-xl h-full flex flex-col max-h-[85vh]">
        <div>
          <h3 className="text-xl font-bold text-slate-100">Saved Profiles</h3>
          <p className="text-sm text-slate-400 mt-1">Available identities for quick trip generation.</p>
        </div>

        {customers.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500 border border-slate-800 border-dashed rounded-2xl">
            <User className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-sm font-semibold">No profiles found</p>
            <p className="text-xs mt-1">Add a traveller to get started.</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {customers.map((c) => (
              <div key={c.id} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-5 group hover:border-slate-700 transition-all">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h4 className="text-base font-bold text-slate-200">{c.customerName}</h4>
                    <p className="text-xs text-slate-400">{c.email}</p>
                  </div>
                  {c.idDocumentPath && (
                    <button onClick={() => handleViewDocument(c.idDocumentPath!)} className="p-2 bg-slate-900 text-blue-400 rounded-lg hover:bg-slate-800 transition-colors shrink-0" title="View Document">
                      <FileText className="w-4 h-4" />
                    </button>
                  )}
                </div>
                
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-800/50">
                  <span className="px-2 py-1 bg-rose-500/10 text-rose-400 rounded-md text-[10px] font-bold border border-rose-500/20">{c.travelStyle || 'Balanced'}</span>
                  <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 rounded-md text-[10px] font-bold border border-emerald-500/20">{c.budgetRange || 'Standard'}</span>
                  <span className="px-2 py-1 bg-orange-500/10 text-orange-400 rounded-md text-[10px] font-bold border border-orange-500/20">{c.foodPreferences || 'Any Food'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
