"use client";

import React from "react";
import { VoyiqProvider, useVoyiq } from "@/lib/VoyiqContext";
import AuthScreen from "@/components/auth/AuthScreen";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import DashboardTab from "@/components/dashboard/DashboardTab";
import TravelLibraryTab from "@/components/library/TravelLibraryTab";
import TravellerProfilesTab from "@/components/profiles/TravellerProfilesTab";
import AIPlannerTab from "@/components/planner/AIPlannerTab";
import JourneyTrackerTab from "@/components/tracker/JourneyTrackerTab";
import AdminTab from "@/components/admin/AdminTab";

function Shell() {
  const { currentUser, loading, activeTab, toastMessage } = useVoyiq();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-500">
        <div className="w-12 h-12 border-4 border-slate-800 border-t-blue-500 rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-semibold tracking-widest uppercase">Initializing Voyiq Workspace...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        {toastMessage && (
          <div className="fixed top-4 right-4 bg-slate-800 text-slate-100 px-6 py-3 rounded-xl shadow-2xl z-50 animate-slide-in font-medium text-sm border border-slate-700">
            {toastMessage}
          </div>
        )}
        <AuthScreen />
      </>
    );
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* Dynamic Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-600/5 blur-[150px] rounded-full mix-blend-screen -translate-y-1/2 translate-x-1/3"></div>
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-emerald-600/5 blur-[150px] rounded-full mix-blend-screen translate-y-1/3 -translate-x-1/3"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.02]"></div>
      </div>

      <Sidebar />

      <main className="flex-1 flex flex-col min-w-0 relative z-10 overflow-hidden bg-slate-950/40">
        <Header />
        
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          {activeTab === "dashboard" && <DashboardTab />}
          {activeTab === "library" && <TravelLibraryTab />}
          {activeTab === "profiles" && <TravellerProfilesTab />}
          {activeTab === "planner" && <AIPlannerTab />}
          {activeTab === "tracker" && <JourneyTrackerTab />}
          {activeTab === "admin" && <AdminTab />}
        </div>
      </main>

      {/* Global Toast */}
      {toastMessage && (
        <div className="fixed top-4 right-4 bg-slate-800 text-slate-100 px-6 py-3 rounded-xl shadow-2xl z-[100] animate-slide-in font-medium text-sm border border-slate-700">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <VoyiqProvider>
      <Shell />
    </VoyiqProvider>
  );
}
