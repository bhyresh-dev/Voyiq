import React from "react";
import { useVoyiq } from "@/lib/VoyiqContext";

export default function Header() {
  const { activeTab } = useVoyiq();

  const getHeaderInfo = () => {
    switch (activeTab) {
      case "dashboard":
        return { subtitle: "Overview", title: "Travel Workspace" };
      case "library":
        return { subtitle: "Repository", title: "Travel Library" };
      case "profiles":
        return { subtitle: "Personalization", title: "Traveller Profiles" };
      case "planner":
        return { subtitle: "Creation", title: "AI Trip Planner" };
      case "tracker":
        return { subtitle: "Active", title: "Journey Tracker" };
      case "admin":
        return { subtitle: "System", title: "Admin Console" };
      default:
        return { subtitle: "Overview", title: "Travel Workspace" };
    }
  };

  const { subtitle, title } = getHeaderInfo();

  return (
    <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md px-8 py-5 flex items-center justify-between shrink-0 sticky top-0 z-10 shadow-sm">
      <div>
        <p className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500 mb-0.5">
          {subtitle}
        </p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100 capitalize">
          {title}
        </h2>
      </div>
    </header>
  );
}
