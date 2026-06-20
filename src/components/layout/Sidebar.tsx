import React from "react";
import {
  Compass,
  Settings,
  LogOut,
  Plus,
  Activity,
  Users,
  Navigation,
  Library
} from "lucide-react";
import { useVoyiq } from "@/lib/VoyiqContext";
import { insforge } from "@/lib/insforge";

export default function Sidebar() {
  const { currentUser, activeTab, setActiveTab, setCurrentUser, showToast, setActiveTrip } = useVoyiq();

  const handleLogout = async () => {
    await insforge.auth.signOut();
    setCurrentUser(null);
    showToast("Signed out successfully");
    setActiveTab("dashboard");
    setActiveTrip(null);
  };

  if (!currentUser) return null;

  return (
    <aside className="w-64 border-r border-slate-800 bg-slate-900/40 backdrop-blur-md flex flex-col justify-between p-6 shrink-0 z-10 relative">
      <div className="space-y-8">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-8 h-8 bg-blue-600/20 text-blue-400 rounded-lg shadow-[0_0_15px_rgba(37,99,235,0.2)]">
            <Compass className="w-4 h-4" />
          </span>
          <div>
            <h1 className="text-md font-bold tracking-tight bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">Voyiq</h1>
            <p className="text-[9px] uppercase tracking-widest text-slate-500 font-extrabold">Next-Gen Portal</p>
          </div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800/60 rounded-2xl p-4 shadow-inner">
          <p className="text-[9px] uppercase tracking-wider text-slate-500 font-bold">Logged In</p>
          <h2 className="text-sm font-bold text-slate-200 mt-1 truncate">{currentUser.username}</h2>
          <p className="text-xs text-slate-400 truncate">{currentUser.email}</p>
          <span className={`inline-block text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full mt-2 ${currentUser.role === "admin" ? "bg-red-500/10 text-red-400" : "bg-blue-500/10 text-blue-400"}`}>
            {currentUser.role}
          </span>
        </div>

        <nav className="flex flex-col gap-2">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left ${activeTab === "dashboard" ? "bg-blue-600/15 text-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-blue-500/20" : "hover:bg-slate-800/40 text-slate-400 border border-transparent"}`}
          >
            <Activity className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab("library")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left ${activeTab === "library" ? "bg-blue-600/15 text-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-blue-500/20" : "hover:bg-slate-800/40 text-slate-400 border border-transparent"}`}
          >
            <Library className="w-4 h-4" />
            <span>Travel Library</span>
          </button>

          <button
            onClick={() => setActiveTab("planner")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left ${activeTab === "planner" ? "bg-blue-600/15 text-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-blue-500/20" : "hover:bg-slate-800/40 text-slate-400 border border-transparent"}`}
          >
            <Plus className="w-4 h-4" />
            <span>AI Trip Planner</span>
          </button>

          <button
            onClick={() => setActiveTab("tracker")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left ${activeTab === "tracker" ? "bg-blue-600/15 text-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-blue-500/20" : "hover:bg-slate-800/40 text-slate-400 border border-transparent"}`}
          >
            <Navigation className="w-4 h-4" />
            <span>Journey Tracker</span>
          </button>

          <button
            onClick={() => setActiveTab("profiles")}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left ${activeTab === "profiles" ? "bg-blue-600/15 text-blue-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-blue-500/20" : "hover:bg-slate-800/40 text-slate-400 border border-transparent"}`}
          >
            <Users className="w-4 h-4" />
            <span>Traveller Profiles</span>
          </button>

          {currentUser.role === "admin" && (
            <button
              onClick={() => setActiveTab("admin")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 text-left mt-4 border-t border-slate-800 pt-4 rounded-t-none ${activeTab === "admin" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
            >
              <Settings className="w-4 h-4" />
              <span>Admin Console</span>
            </button>
          )}
        </nav>
      </div>

      <div className="space-y-4">
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 border border-slate-800 hover:bg-slate-800/60 active:bg-slate-900 transition-colors text-slate-400 rounded-xl py-3 text-xs font-bold"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
