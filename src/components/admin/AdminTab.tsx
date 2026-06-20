import React from "react";
import { useVoyiq } from "@/lib/VoyiqContext";

export default function AdminTab() {
  const { allUsers, allTrips } = useVoyiq();

  return (
    <div className="space-y-6 animate-fade-in">
      <h3 className="text-xl font-bold text-slate-100">Admin Console</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6">
          <h4 className="text-sm font-bold text-slate-200 mb-4">All Users</h4>
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
            {allUsers.map(u => (
              <div key={u.id} className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex justify-between items-center">
                <div>
                  <p className="text-xs font-bold text-slate-200">{u.username}</p>
                  <p className="text-[10px] text-slate-500">{u.email}</p>
                </div>
                <span className="text-[10px] uppercase font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md">{u.role}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6">
          <h4 className="text-sm font-bold text-slate-200 mb-4">All System Trips</h4>
          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
            {allTrips.map(t => (
              <div key={t.id} className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                <div className="flex justify-between items-center mb-1">
                  <p className="text-xs font-bold text-slate-200">{t.fromCity} &rarr; {t.toCity}</p>
                  <span className="text-[9px] uppercase font-bold text-emerald-400">{t.status}</span>
                </div>
                <p className="text-[10px] text-slate-500">Customer: {t.customerName}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
