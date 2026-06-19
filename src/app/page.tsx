"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  Compass,
  Settings,
  LogOut,
  Plus,
  Upload,
  Send,
  Activity,
  Users,
  CheckCircle,
  FileText,
  AlertCircle,
  PlusCircle,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  MessageSquare,
  Navigation
} from "lucide-react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  doc,
  query,
  where
} from "firebase/firestore";
import { auth, db } from "@/lib/firebaseClient";
import { supabase } from "@/lib/supabaseClient";

// Import Leaflet Map dynamically to prevent Node SSR compilation crash
const MapComponent = dynamic(() => import("@/components/MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full min-h-[400px] flex items-center justify-center bg-slate-900/60 backdrop-blur-md text-slate-400 rounded-2xl border border-slate-800">
      <p className="text-sm animate-pulse">Loading dynamic world map...</p>
    </div>
  ),
});

// TypeScript interfaces
interface UserProfile {
  uid: string;
  email: string;
  username: string;
  role: "user" | "admin";
}

interface CustomerProfile {
  id: string;
  createdBy: string;
  customerName: string;
  dob: string;
  age: number;
  phone: string;
  email: string;
  idType: string;
  idNum: string;
  idDocumentUrl?: string;
}

interface Waypoint {
  day: number;
  time: string;
  locationName: string;
  latitude: number;
  longitude: number;
  activity: string;
  cost: number;
  status: "pending" | "active" | "completed";
}

interface ChatMessage {
  sender: "system" | "user";
  message: string;
  timestamp: string;
}

interface Trip {
  id: string;
  userId: string;
  customerName: string;
  fromCity: string;
  toCity: string;
  waypoints: Waypoint[];
  status: "active" | "completed" | "cancelled";
  currentMilestoneIndex: number;
  chatHistory: ChatMessage[];
  createdAt: string;
}

interface PlannerChatMessage {
  sender: "user" | "bot";
  text: string;
  options?: {
    optionA: { title: string; description: string; waypoints: Waypoint[] };
    optionB: { title: string; description: string; waypoints: Waypoint[] };
    optionC: { title: string; description: string; waypoints: Waypoint[] };
  };
}

export default function App() {

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Auth form states
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [authRole, setAuthRole] = useState<"user" | "admin">("user");
  const [authError, setAuthError] = useState("");

  // Shell navigation
  const [activeTab, setActiveTab] = useState<"dashboard" | "profiles" | "planner" | "tracker" | "admin">("dashboard");

  // Core data states
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [toastMessage, setToastMessage] = useState("");

  // Customer form states
  const [custName, setCustName] = useState("");
  const [custDob, setCustDob] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custIdType, setCustIdType] = useState("Passport");
  const [custIdNum, setCustIdNum] = useState("");
  const [custFile, setCustFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Planner states
  const [planCustomer, setPlanCustomer] = useState("");
  const [planFrom, setPlanFrom] = useState("Mumbai");
  const [planTo, setPlanTo] = useState("Delhi");
  const [planDays, setPlanDays] = useState(3);
  const [planPromptText, setPlanPromptText] = useState("");
  const [planLoading, setPlanLoading] = useState(false);

  // Conversational Planner Feed State
  const [plannerFeed, setPlannerFeed] = useState<PlannerChatMessage[]>([
    {
      sender: "bot",
      text: "Hello! Select a traveler and origin/destination on the right, then tell me what kind of trip you want to generate. I will build 3 options for you!",
    }
  ]);
  const [activeGeneratedOptions, setActiveGeneratedOptions] = useState<any>(null);
  const [selectedOptionTab, setSelectedOptionTab] = useState<"optionA" | "optionB" | "optionC">("optionA");

  // Mix-and-match Custom Canvas state
  const [customCanvasWaypoints, setCustomCanvasWaypoints] = useState<Waypoint[]>([]);

  // Inline edit waypoint states
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editWpName, setEditWpName] = useState("");
  const [editWpTime, setEditWpTime] = useState("");
  const [editWpActivity, setEditWpActivity] = useState("");
  const [editWpCost, setEditWpCost] = useState(0);

  // Add custom waypoint states
  const [showAddCustomWp, setShowAddCustomWp] = useState(false);
  const [newWpName, setNewWpName] = useState("");
  const [newWpTime, setNewWpTime] = useState("10:00 AM");
  const [newWpActivity, setNewWpActivity] = useState("");
  const [newWpCost, setNewWpCost] = useState(250);
  const [newWpDay, setNewWpDay] = useState(1);
  const [newWpLat, setNewWpLat] = useState(28.6);
  const [newWpLng, setNewWpLng] = useState(77.2);

  // Tracker states
  const [selectedTripId, setSelectedTripId] = useState("");
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [userReplyText, setUserReplyText] = useState("");

  // Admin states
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allTrips, setAllTrips] = useState<Trip[]>([]);

  // Firebase listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        // Optimistically set a basic user to immediately unblock the UI
        setCurrentUser({
          uid: fbUser.uid,
          email: fbUser.email || "",
          username: "User",
          role: "user",
        });
        setLoading(false);

        try {
          const q = query(collection(db, "users"), where("uid", "==", fbUser.uid));
          const snapshot = await getDocs(q);
          if (!snapshot.empty) {
            const docData = snapshot.docs[0].data();
            setCurrentUser({
              uid: fbUser.uid,
              email: fbUser.email || "",
              username: docData.username || "User",
              role: docData.role || "user",
            });
          }
        } catch (e) {
          console.error(e);
        }
      } else {
        setCurrentUser(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch data depending on session state
  useEffect(() => {
    if (currentUser) {
      fetchData();
    }
  }, [currentUser]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const fetchData = async () => {
    try {
      // Load customers
      const qCust = query(collection(db, "customers"), where("createdBy", "==", currentUser?.uid));
      const custSnap = await getDocs(qCust);
      const custsList: CustomerProfile[] = [];
      custSnap.forEach((doc) => {
        custsList.push({ id: doc.id, ...doc.data() } as CustomerProfile);
      });
      setCustomers(custsList);

      // Load trips
      const qTrip = query(collection(db, "trips"), where("userId", "==", currentUser?.uid));
      const tripSnap = await getDocs(qTrip);
      const tripsList: Trip[] = [];
      tripSnap.forEach((doc) => {
        tripsList.push({ id: doc.id, ...doc.data() } as Trip);
      });
      setTrips(tripsList);

      if (currentUser?.role === "admin") {
        // Load all users
        const usersSnap = await getDocs(collection(db, "users"));
        const usersList: UserProfile[] = [];
        usersSnap.forEach((doc) => {
          usersList.push(doc.data() as UserProfile);
        });
        setAllUsers(usersList);

        // Load all trips
        const allTripsSnap = await getDocs(collection(db, "trips"));
        const allTripsList: Trip[] = [];
        allTripsSnap.forEach((doc) => {
          allTripsList.push({ id: doc.id, ...doc.data() } as Trip);
        });
        setAllTrips(allTripsList);
      }
    } catch (err) {
      console.error("Data Fetch Error:", err);
    }
  };

  // Auth Handlers
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    try {
      if (authMode === "register") {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        const profile: UserProfile = {
          uid: cred.user.uid,
          email: authEmail,
          username: authUsername || "Traveler",
          role: authRole,
        };
        await addDoc(collection(db, "users"), profile);
        setCurrentUser(profile);
        showToast("Account created successfully!");
      } else {
        const cred = await signInWithEmailAndPassword(auth, authEmail, authPassword);
        const q = query(collection(db, "users"), where("uid", "==", cred.user.uid));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const data = snap.docs[0].data();
          setCurrentUser({
            uid: cred.user.uid,
            email: authEmail,
            username: data.username || "User",
            role: data.role || "user",
          });
        } else {
          setCurrentUser({
            uid: cred.user.uid,
            email: authEmail,
            username: "User",
            role: "user",
          });
        }
        showToast("Signed in successfully!");
      }
    } catch (err: any) {
      setAuthError(err.message || "Authentication error.");
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setCurrentUser(null);
    showToast("Signed out successfully");
    setActiveTab("dashboard");
    setActiveTrip(null);
  };

  // Customer Profiling Form
  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName || !custDob || !custPhone || !custEmail) {
      showToast("Please fill all required profile fields.");
      return;
    }

    setUploadingFile(true);
    let uploadedUrl = "";

    try {
      if (custFile) {
        const fileExt = custFile.name.split(".").pop();
        const fileName = `${currentUser?.uid}-${Date.now()}.${fileExt}`;
        const { data, error } = await supabase.storage
          .from("travel-docs")
          .upload(fileName, custFile);

        if (error) throw error;

        const { data: publicUrlData } = supabase.storage
          .from("travel-docs")
          .getPublicUrl(fileName);

        uploadedUrl = publicUrlData.publicUrl;
      }

      const age = new Date().getFullYear() - new Date(custDob).getFullYear();

      const newCust = {
        createdBy: currentUser?.uid,
        customerName: custName,
        dob: custDob,
        age,
        phone: custPhone,
        email: custEmail,
        idType: custIdType,
        idNum: custIdNum,
        idDocumentUrl: uploadedUrl,
      };
      await addDoc(collection(db, "customers"), newCust);

      showToast("Traveler profile saved successfully!");
      setCustName("");
      setCustDob("");
      setCustPhone("");
      setCustEmail("");
      setCustIdNum("");
      setCustFile(null);
      fetchData();
      setActiveTab("planner");
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "Failed to save profile.");
    } finally {
      setUploadingFile(false);
    }
  };

  // AI Chat Planner Form Submissions
  const handlePlannerPromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planCustomer) {
      showToast("Select a traveler profile from the sidebar first.");
      return;
    }
    const queryText = planPromptText.trim();
    if (!queryText) return;

    // Append user query to chat feed
    const updatedFeed: PlannerChatMessage[] = [
      ...plannerFeed,
      { sender: "user", text: queryText }
    ];
    setPlannerFeed(updatedFeed);
    setPlanPromptText("");
    setPlanLoading(true);

    try {
      const response = await fetch("/api/generate-trip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromCity: planFrom,
          toCity: planTo,
          days: planDays,
          interests: queryText,
          history: plannerFeed,
          previousOptions: activeGeneratedOptions,
        }),
      });
      const data = await response.json();

      if (data.success) {
        const optionPack = {
          optionA: data.optionA,
          optionB: data.optionB,
          optionC: data.optionC,
        };
        setActiveGeneratedOptions(optionPack);

        // Append response from bot with options
        setPlannerFeed([
          ...updatedFeed,
          {
            sender: "bot",
            text: `Awesome! I generated 3 distinct options based on your prompt: "${queryText}". You can inspect the tabs and click the "+" button to add activities to your Final Custom Canvas, or click 'Use as Base Plan' to start.`,
            options: optionPack,
          }
        ]);
        showToast(data.isMock ? "Mock multi-plans generated successfully" : "Generated 3 NVIDIA AI plans!");
      } else {
        setPlannerFeed([
          ...updatedFeed,
          { sender: "bot", text: `I encountered an error while generating plans: ${data.error || "Please check endpoint status."}` }
        ]);
      }
    } catch (err) {
      setPlannerFeed([
        ...updatedFeed,
        { sender: "bot", text: "Failed to connect to AI generation API. Please check server logs." }
      ]);
    } finally {
      setPlanLoading(false);
    }
  };

  // Mix and Match Canvas Handlers
  const addWaypointToCanvas = (wp: Waypoint) => {
    // Add copy of waypoint to canvas
    setCustomCanvasWaypoints([...customCanvasWaypoints, { ...wp, status: "pending" }]);
    showToast(`Added "${wp.locationName}" to Custom Plan`);
  };

  const setPlanAsBase = (waypoints: Waypoint[]) => {
    setCustomCanvasWaypoints(waypoints.map((wp) => ({ ...wp, status: "pending" })));
    showToast("Plan set as Canvas base. You can now edit waypoints below.");
  };

  const removeWaypointFromCanvas = (idx: number) => {
    const updated = customCanvasWaypoints.filter((_, i) => i !== idx);
    setCustomCanvasWaypoints(updated);
    if (editingIndex === idx) setEditingIndex(null);
  };

  const moveWaypoint = (idx: number, direction: "up" | "down") => {
    if (direction === "up" && idx === 0) return;
    if (direction === "down" && idx === customCanvasWaypoints.length - 1) return;

    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    const updated = [...customCanvasWaypoints];
    const temp = updated[idx];
    updated[idx] = updated[targetIdx];
    updated[targetIdx] = temp;

    setCustomCanvasWaypoints(updated);
    setEditingIndex(null);
  };

  const startEditingWaypoint = (idx: number) => {
    const wp = customCanvasWaypoints[idx];
    setEditingIndex(idx);
    setEditWpName(wp.locationName);
    setEditWpTime(wp.time);
    setEditWpActivity(wp.activity);
    setEditWpCost(wp.cost);
  };

  const saveEditedWaypoint = (idx: number) => {
    const updated = [...customCanvasWaypoints];
    updated[idx] = {
      ...updated[idx],
      locationName: editWpName,
      time: editWpTime,
      activity: editWpActivity,
      cost: editWpCost,
    };
    setCustomCanvasWaypoints(updated);
    setEditingIndex(null);
    showToast("Waypoint updated locally");
  };

  const handleAddCustomSpot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWpName || !newWpActivity) {
      showToast("Please fill all custom spot details.");
      return;
    }

    const newWp: Waypoint = {
      day: newWpDay,
      time: newWpTime,
      locationName: newWpName,
      latitude: newWpLat,
      longitude: newWpLng,
      activity: newWpActivity,
      cost: newWpCost,
      status: "pending",
    };

    setCustomCanvasWaypoints([...customCanvasWaypoints, newWp]);
    showToast(`Added custom spot: "${newWpName}"`);

    // Reset inputs
    setNewWpName("");
    setNewWpActivity("");
    setNewWpCost(250);
    setShowAddCustomWp(false);
  };

  const handleSaveCustomTrip = async () => {
    if (customCanvasWaypoints.length === 0) {
      showToast("Your Final Custom Plan is empty! Add waypoints first.");
      return;
    }

    try {
      const newTrip: Omit<Trip, "id"> = {
        userId: currentUser?.uid || "",
        customerName: planCustomer,
        fromCity: planFrom,
        toCity: planTo,
        waypoints: customCanvasWaypoints,
        status: "active",
        currentMilestoneIndex: 0,
        chatHistory: [
          {
            sender: "system",
            message: `Hello ${planCustomer}! I am your AI Travel Assistant. Your custom journey from ${planFrom} to ${planTo} is scheduled. Have you arrived at your departure checkpoint at ${planFrom} Airport?`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }
        ],
        createdAt: new Date().toLocaleDateString(),
      };

      const docRef = await addDoc(collection(db, "trips"), newTrip);
      setSelectedTripId(docRef.id);
      setActiveTrip({ id: docRef.id, ...newTrip });

      showToast("Custom Travel Plan saved successfully!");
      setCustomCanvasWaypoints([]);
      setActiveTab("tracker");
      fetchData();
    } catch (err) {
      showToast("Failed to save trip.");
    }
  };

  // Conversational Check-in Tracking Handlers
  const handleSelectTrip = (tripId: string) => {
    setSelectedTripId(tripId);
    const found = trips.find((t) => t.id === tripId) || null;
    setActiveTrip(found);
  };

  const handleSendReply = async (quickResponse?: string) => {
    const text = (quickResponse || userReplyText).trim();
    if (!text || !activeTrip) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      sender: "user",
      message: text,
      timestamp: timeStr,
    };

    const nextIndex = activeTrip.currentMilestoneIndex + 1;
    const isCompleted = nextIndex >= activeTrip.waypoints.length;

    let botResponse = "";
    if (text.toLowerCase().includes("no") || text.toLowerCase().includes("delay") || text.toLowerCase().includes("not")) {
      botResponse = `Understood. I will log a delay status for your waypoint. Let me know when you arrive or if we need to adjust downstream bookings.`;
    } else {
      if (isCompleted) {
        botResponse = `Fantastic! You have completed all milestones for your trip to ${activeTrip.toCity}. We hope you had a wonderful journey!`;
      } else {
        const nextWaypoint = activeTrip.waypoints[nextIndex];
        botResponse = `Excellent! Milestone ${activeTrip.currentMilestoneIndex + 1} completed. Next, please check in once you arrive at ${nextWaypoint.locationName} scheduled for ${nextWaypoint.time}. Have you reached there?`;
      }
    }

    const systemMsg: ChatMessage = {
      sender: "system",
      message: botResponse,
      timestamp: timeStr,
    };

    const updatedHistory = [...activeTrip.chatHistory, userMsg, systemMsg];

    const updatedWaypoints = activeTrip.waypoints.map((wp, idx) => {
      if (idx === activeTrip.currentMilestoneIndex) {
        return { ...wp, status: "completed" as const };
      }
      if (idx === nextIndex) {
        return { ...wp, status: "active" as const };
      }
      return wp;
    });

    const updatedTrip: Trip = {
      ...activeTrip,
      chatHistory: updatedHistory,
      waypoints: updatedWaypoints,
      currentMilestoneIndex: isCompleted ? activeTrip.currentMilestoneIndex : nextIndex,
      status: isCompleted ? "completed" : activeTrip.status,
    };

    setActiveTrip(updatedTrip);
    setUserReplyText("");

    try {
      const docRef = doc(db, "trips", activeTrip.id);
      await updateDoc(docRef, {
        chatHistory: updatedHistory,
        waypoints: updatedWaypoints,
        currentMilestoneIndex: updatedTrip.currentMilestoneIndex,
        status: updatedTrip.status,
      });
      fetchData();
    } catch (err) {
      showToast("Database update failed.");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm font-semibold tracking-wide text-slate-400">LOADING VOYIQ PORTAL...</p>
        </div>
      </div>
    );
  }

  // Authentication Card View
  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-80 h-80 rounded-full bg-blue-600/10 blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-emerald-600/10 blur-3xl"></div>

        <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10">
          <div className="text-center mb-8">
            <span className="inline-flex items-center justify-center w-12 h-12 bg-blue-600/20 text-blue-400 rounded-2xl mb-4">
              <Compass className="w-6 h-6 animate-spin-slow" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">Voyiq Travel Planner</h1>
            <p className="text-xs text-slate-400 mt-2 font-medium">NVIDIA NIM AI-Powered Itineraries & Conversational Journey Tracking</p>
          </div>

          {authError && (
            <div className="mb-6 p-4 bg-red-950/40 border border-red-900/60 text-red-300 text-xs rounded-xl flex items-start gap-3">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="flex border-b border-slate-800 mb-6">
            <button
              type="button"
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${authMode === "login" ? "text-blue-400 border-blue-400" : "text-slate-400 border-transparent"}`}
              onClick={() => setAuthMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${authMode === "register" ? "text-blue-400 border-blue-400" : "text-slate-400 border-transparent"}`}
              onClick={() => setAuthMode("register")}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">Username</label>
                <input
                  type="text"
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  placeholder="Create username"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-slate-100 transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-2">Email Address</label>
              <input
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-slate-100 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-2">Password</label>
              <input
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-slate-100 transition-colors"
              />
            </div>

            {authMode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">Account Role</label>
                <select
                  value={authRole}
                  onChange={(e) => setAuthRole(e.target.value as "user" | "admin")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-slate-100 transition-colors"
                >
                  <option value="user">Traveler (User)</option>
                  <option value="admin">Administrator (Admin)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-colors text-white font-semibold rounded-xl py-3 text-sm mt-6"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>


        </div>
      </div>
    );
  }

  // Dashboard Shell View
  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 border border-slate-800 px-5 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Side Rail */}
      <aside className="w-64 border-r border-slate-800 bg-slate-900/40 backdrop-blur-md flex flex-col justify-between p-6 shrink-0">
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center w-8 h-8 bg-blue-600/20 text-blue-400 rounded-lg">
              <Compass className="w-4 h-4" />
            </span>
            <div>
              <h1 className="text-md font-bold tracking-tight">Voyiq</h1>
              <p className="text-[9px] uppercase tracking-widest text-slate-500 font-extrabold">Next-Gen Portal</p>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800/60 rounded-2xl p-4">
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
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors text-left ${activeTab === "dashboard" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
            >
              <Activity className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab("profiles")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors text-left ${activeTab === "profiles" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
            >
              <Users className="w-4 h-4" />
              <span>Traveller Profile</span>
            </button>

            <button
              onClick={() => setActiveTab("planner")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors text-left ${activeTab === "planner" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
            >
              <Plus className="w-4 h-4" />
              <span>AI Trip Planner</span>
            </button>

            <button
              onClick={() => setActiveTab("tracker")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors text-left ${activeTab === "tracker" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
            >
              <Navigation className="w-4 h-4" />
              <span>Conversational Tracker</span>
            </button>

            {currentUser.role === "admin" && (
              <button
                onClick={() => setActiveTab("admin")}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors text-left ${activeTab === "admin" ? "bg-blue-600/15 text-blue-400" : "hover:bg-slate-800/40 text-slate-400"}`}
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

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-950">
        <header className="border-b border-slate-800 px-8 py-5 flex items-center justify-between shrink-0">
          <div>
            <p className="text-[10px] uppercase font-extrabold tracking-widest text-slate-500">
              {activeTab === "dashboard" ? "Overview" : activeTab === "profiles" ? "Step 1" : activeTab === "planner" ? "Step 2" : "Active Tracking"}
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-100 capitalize">
              {activeTab === "dashboard" ? "Travel Workspace" : activeTab === "profiles" ? "Traveller Profile Manager" : activeTab === "planner" ? "AI Chat & Mix Planner" : activeTab === "tracker" ? "Journey Check-in Tracker" : "Admin Dashboard"}
            </h2>
          </div>

        </header>

        <div className="flex-1 p-8 min-h-0 overflow-y-auto">
          {/* TAB 1: DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <article className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 relative overflow-hidden">
                  <span className="inline-flex p-3 bg-blue-600/10 text-blue-400 rounded-xl mb-4"><Users className="w-5 h-5" /></span>
                  <h3 className="text-2xl font-bold">{customers.length}</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-1">Saved Travelers</p>
                  <div className="absolute right-4 bottom-4 text-slate-800 opacity-20"><Users className="w-16 h-16" /></div>
                </article>

                <article className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 relative overflow-hidden">
                  <span className="inline-flex p-3 bg-emerald-600/10 text-emerald-400 rounded-xl mb-4"><Compass className="w-5 h-5" /></span>
                  <h3 className="text-2xl font-bold">{trips.length}</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-1">Generated Itineraries</p>
                  <div className="absolute right-4 bottom-4 text-slate-800 opacity-20"><Compass className="w-16 h-16" /></div>
                </article>

                <article className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 relative overflow-hidden">
                  <span className="inline-flex p-3 bg-purple-600/10 text-purple-400 rounded-xl mb-4"><CheckCircle className="w-5 h-5" /></span>
                  <h3 className="text-2xl font-bold">{trips.filter(t => t.status === "completed").length}</h3>
                  <p className="text-xs text-slate-400 font-semibold mt-1">Completed Trips</p>
                  <div className="absolute right-4 bottom-4 text-slate-800 opacity-20"><CheckCircle className="w-16 h-16" /></div>
                </article>
              </div>

              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-200">Ready to build your next destination itinerary?</h3>
                  <p className="text-xs text-slate-400">Launch the NVIDIA Llama AI engine to construct daily attraction waypoints, schedules, and custom route estimates.</p>
                </div>
                <button
                  onClick={() => setActiveTab("planner")}
                  className="bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-colors text-white font-semibold text-xs px-5 py-3 rounded-xl shrink-0"
                >
                  Launch AI Planner
                </button>
              </div>

              <div className="bg-slate-900/40 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="px-6 py-5 border-b border-slate-800">
                  <h3 className="text-sm font-bold">Recent Travel Plans</h3>
                </div>
                {trips.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No active itineraries. Go to AI Planner to create one!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500 font-semibold uppercase">
                          <th className="px-6 py-4">Traveler</th>
                          <th className="px-6 py-4">Route</th>
                          <th className="px-6 py-4">Checkpoints</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Created</th>
                          <th className="px-6 py-4">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {trips.map((trip) => (
                          <tr key={trip.id} className="hover:bg-slate-900/25">
                            <td className="px-6 py-4 font-semibold text-slate-300">{trip.customerName}</td>
                            <td className="px-6 py-4">{trip.fromCity} to {trip.toCity}</td>
                            <td className="px-6 py-4">{trip.waypoints.length} points</td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9px] ${trip.status === "completed" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}`}>
                                {trip.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-slate-400">{trip.createdAt}</td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => {
                                  setSelectedTripId(trip.id);
                                  setActiveTrip(trip);
                                  setActiveTab("tracker");
                                }}
                                className="text-blue-400 hover:text-blue-300 font-semibold"
                              >
                                View Tracker
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: PROFILES */}
          {activeTab === "profiles" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-6">
                <div>
                  <h3 className="text-md font-bold text-slate-200">Add Traveler Profile</h3>
                  <p className="text-xs text-slate-400 mt-1">Enter traveler registration details and upload their verification document.</p>
                </div>

                <form onSubmit={handleCustomerSubmit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">Traveler Name</label>
                      <input
                        type="text"
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder="Full traveler name"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">Date of Birth</label>
                      <input
                        type="date"
                        value={custDob}
                        onChange={(e) => setCustDob(e.target.value)}
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">Phone Number</label>
                      <input
                        type="tel"
                        value={custPhone}
                        onChange={(e) => setCustPhone(e.target.value)}
                        placeholder="+91 9999999999"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">Email Address</label>
                      <input
                        type="email"
                        value={custEmail}
                        onChange={(e) => setCustEmail(e.target.value)}
                        placeholder="traveler@example.com"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">ID Document Type</label>
                      <select
                        value={custIdType}
                        onChange={(e) => setCustIdType(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      >
                        <option value="Passport">Passport</option>
                        <option value="Aadhaar Card">Aadhaar Card</option>
                        <option value="Driver's License">Driver's License</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-2 font-semibold">ID Number</label>
                      <input
                        type="text"
                        value={custIdNum}
                        onChange={(e) => setCustIdNum(e.target.value)}
                        placeholder="Enter ID number"
                        required
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-2 font-semibold">Upload ID Copy (Passport/Aadhaar)</label>
                    <div className="flex items-center justify-center w-full">
                      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-800 border-dashed rounded-xl cursor-pointer bg-slate-950/60 hover:bg-slate-900/60 transition-colors">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <Upload className="w-6 h-6 text-slate-500 mb-2" />
                          <p className="text-[11px] text-slate-400"><span className="font-semibold text-blue-400">Click to upload</span> or drag and drop</p>
                          <p className="text-[9px] text-slate-500 mt-1">PDF, PNG, JPG (max 4MB)</p>
                          {custFile && <p className="text-[11px] text-emerald-400 mt-2 font-semibold truncate max-w-xs">{custFile.name}</p>}
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => setCustFile(e.target.files ? e.target.files[0] : null)}
                        />
                      </label>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={uploadingFile}
                    className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 transition-colors text-white font-semibold rounded-xl py-3 text-xs"
                  >
                    {uploadingFile ? "Saving Traveler Info & Uploading Document..." : "Save Traveler Profile"}
                  </button>
                </form>
              </div>

              <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-6">
                <div>
                  <h3 className="text-md font-bold text-slate-200">Registered Travelers</h3>
                  <p className="text-xs text-slate-400 mt-1">Profiles available for generating itineraries.</p>
                </div>

                {customers.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No travelers added yet. Add a profile on the left.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {customers.map((c) => (
                      <div key={c.id} className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 flex items-center justify-between gap-4">
                        <div className="space-y-1">
                          <h4 className="text-sm font-semibold text-slate-200">{c.customerName}</h4>
                          <p className="text-xs text-slate-400">Age: {c.age} | {c.idType} ({c.idNum})</p>
                          <p className="text-xs text-slate-500">{c.email} | {c.phone}</p>
                        </div>
                        {c.idDocumentUrl && (
                          <a
                            href={c.idDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 border border-slate-800 rounded-lg bg-slate-900 text-blue-400 hover:bg-slate-800 transition-colors inline-flex items-center justify-center"
                            title="View verification doc"
                          >
                            <FileText className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: AI CHAT PLANNER WORKSPACE */}
          {activeTab === "planner" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Left & Middle Column (Col span 7): AI Planner Chat Feed & Options display */}
              <div className="xl:col-span-7 space-y-6">

                {/* Router Inputs Sidebar (Floating Card) */}
                <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-5 grid grid-cols-2 md:grid-cols-5 gap-4 items-end text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold">Traveler</label>
                    <select
                      value={planCustomer}
                      onChange={(e) => setPlanCustomer(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none"
                    >
                      <option value="">-- Traveler --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.customerName}>{c.customerName}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold">From</label>
                    <input
                      type="text"
                      value={planFrom}
                      onChange={(e) => setPlanFrom(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold">Destination</label>
                    <select
                      value={planTo}
                      onChange={(e) => setPlanTo(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none"
                    >
                      <option value="Delhi">Delhi, India</option>
                      <option value="Mumbai">Mumbai, India</option>
                      <option value="Bangalore">Bangalore, India</option>
                      <option value="London">London, UK</option>
                      <option value="New York">New York, USA</option>
                      <option value="Paris">Paris, France</option>
                      <option value="Tokyo">Tokyo, Japan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold">Days</label>
                    <input
                      type="number"
                      min="1"
                      max="7"
                      value={planDays}
                      onChange={(e) => setPlanDays(parseInt(e.target.value) || 3)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-100 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <p className="text-[10px] text-slate-500 mb-1">Select targets to lock path.</p>
                  </div>
                </div>

                {/* AI Planner Chat Feed */}
                <div className="bg-slate-900/40 border border-slate-800 rounded-2xl flex flex-col h-[500px]">
                  <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0">
                    <span className="text-xs font-bold text-slate-300">AI Planner Interactive Chat</span>
                    <span className="text-[10px] bg-blue-600/10 text-blue-400 px-2 py-0.5 rounded-full font-semibold">Llama 3 Instruct NIM</span>
                  </div>

                  {/* Chat messages */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {plannerFeed.map((msg, idx) => (
                      <div key={idx} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                        <div className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${msg.sender === "user" ? "bg-blue-600 text-white rounded-tr-none" : "bg-slate-950 border border-slate-800 text-slate-300 rounded-tl-none"}`}>
                          <p>{msg.text}</p>
                        </div>
                      </div>
                    ))}
                    {planLoading && (
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping"></span>
                        <span>NVIDIA AI is designing 3 itinerary options...</span>
                      </div>
                    )}
                  </div>

                  {/* Prompt Box */}
                  <form onSubmit={handlePlannerPromptSubmit} className="p-4 border-t border-slate-800 bg-slate-950/60 flex gap-2 shrink-0">
                    <input
                      type="text"
                      value={planPromptText}
                      onChange={(e) => setPlanPromptText(e.target.value)}
                      placeholder="Prompt AI: 'Give me a food and heritage trip focusing on museums'"
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs focus:outline-none focus:border-blue-500 text-slate-100"
                    />
                    <button
                      type="submit"
                      disabled={planLoading || !planPromptText.trim()}
                      className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 transition-colors text-white px-5 rounded-xl flex items-center justify-center shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {/* AI Multi-Option Tabs display (Visible if generated options exist) */}
                {activeGeneratedOptions && (
                  <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-200">Generated Itinerary Choices</h4>
                        <p className="text-xs text-slate-400">Select an option tab, inspect waypoints, and mix them into your Final Plan.</p>
                      </div>

                      {/* Tabs */}
                      <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800/80 text-xs">
                        {["optionA", "optionB", "optionC"].map((tabKey) => {
                          const opt = activeGeneratedOptions[tabKey as keyof typeof activeGeneratedOptions];
                          return (
                            <button
                              key={tabKey}
                              type="button"
                              onClick={() => setSelectedOptionTab(tabKey as any)}
                              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${selectedOptionTab === tabKey ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
                            >
                              {tabKey === "optionA" ? "Option A" : tabKey === "optionB" ? "Option B" : "Option C"}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Tab Content */}
                    <div className="space-y-4">
                      <div className="bg-slate-950/80 border border-slate-850 p-4 rounded-xl text-xs space-y-1">
                        <strong className="block text-slate-200 font-bold text-sm">{activeGeneratedOptions[selectedOptionTab].title}</strong>
                        <p className="text-slate-400">{activeGeneratedOptions[selectedOptionTab].description}</p>
                        <button
                          onClick={() => setPlanAsBase(activeGeneratedOptions[selectedOptionTab].waypoints)}
                          className="mt-3 bg-blue-600/10 text-blue-400 border border-blue-600/20 px-3 py-1.5 rounded-lg font-semibold hover:bg-blue-600/20 transition-colors"
                        >
                          Use as Base Plan
                        </button>
                      </div>

                      {/* Waypoints for selection */}
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {activeGeneratedOptions[selectedOptionTab].waypoints.map((wp: Waypoint, idx: number) => (
                          <div key={idx} className="bg-slate-950/40 border border-slate-800/60 p-4 rounded-xl text-xs flex items-center justify-between gap-4">
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-500 font-semibold uppercase">Day {wp.day} | {wp.time}</span>
                              <strong className="block text-slate-200">{wp.locationName}</strong>
                              <p className="text-slate-400 leading-relaxed">{wp.activity}</p>
                              <span className="inline-block text-emerald-400 font-bold">Est. Rs.{wp.cost}</span>
                            </div>
                            <button
                              onClick={() => addWaypointToCanvas(wp)}
                              className="bg-blue-600 hover:bg-blue-500 p-2.5 rounded-xl text-white inline-flex items-center justify-center shrink-0"
                              title="Add to custom itinerary"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column (Col span 5): Mix-and-match Custom Canvas */}
              <div className="xl:col-span-5 bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-md font-bold text-slate-200">Final Custom Plan</h3>
                    <p className="text-xs text-slate-400 mt-1">Review, reorder, edit, and confirm your custom travel itinerary canvas.</p>
                  </div>
                  {customCanvasWaypoints.length > 0 && (
                    <button
                      onClick={handleSaveCustomTrip}
                      className="bg-emerald-600 hover:bg-emerald-500 transition-colors text-white text-xs font-semibold px-4 py-2 rounded-lg"
                    >
                      Confirm Itinerary
                    </button>
                  )}
                </div>

                {/* Form to add custom spot */}
                {showAddCustomWp ? (
                  <form onSubmit={handleAddCustomSpot} className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-3 text-xs">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                      <span className="font-semibold text-slate-300">Add Custom Checkpoint</span>
                      <button
                        type="button"
                        onClick={() => setShowAddCustomWp(false)}
                        className="text-slate-500 hover:text-slate-400"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold">Spot Name</label>
                      <input
                        type="text"
                        value={newWpName}
                        onChange={(e) => setNewWpName(e.target.value)}
                        placeholder="e.g. India Gate Garden"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-slate-400 mb-1 font-semibold">Day</label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={newWpDay}
                          onChange={(e) => setNewWpDay(parseInt(e.target.value) || 1)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1 font-semibold">Time</label>
                        <input
                          type="text"
                          value={newWpTime}
                          onChange={(e) => setNewWpTime(e.target.value)}
                          placeholder="e.g. 10:00 AM"
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold">Activity Description</label>
                      <textarea
                        value={newWpActivity}
                        onChange={(e) => setNewWpActivity(e.target.value)}
                        placeholder="Attraction sightseeing and local walking"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none h-16 resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-slate-400 mb-1 font-semibold">Cost (Rs)</label>
                        <input
                          type="number"
                          value={newWpCost}
                          onChange={(e) => setNewWpCost(parseInt(e.target.value) || 0)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1 font-semibold">Lat</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={newWpLat}
                          onChange={(e) => setNewWpLat(parseFloat(e.target.value) || 28.6)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-400 mb-1 font-semibold">Lng</label>
                        <input
                          type="number"
                          step="0.0001"
                          value={newWpLng}
                          onChange={(e) => setNewWpLng(parseFloat(e.target.value) || 77.2)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-emerald-600 hover:bg-emerald-500 transition-colors text-white font-semibold rounded-lg py-2.5"
                    >
                      Insert Waypoint Spot
                    </button>
                  </form>
                ) : (
                  <button
                    onClick={() => setShowAddCustomWp(true)}
                    className="w-full flex items-center justify-center gap-2 border border-dashed border-slate-800 hover:bg-slate-900/60 transition-colors text-slate-400 rounded-xl py-3 text-xs font-semibold"
                  >
                    <PlusCircle className="w-4 h-4 text-blue-400" />
                    <span>Add Custom Checkpoint Spot</span>
                  </button>
                )}

                {/* Canvas Checklist */}
                {customCanvasWaypoints.length === 0 ? (
                  <div className="h-64 border border-slate-800 border-dashed rounded-xl flex flex-col items-center justify-center text-slate-500 text-xs p-4 text-center">
                    <PlusCircle className="w-8 h-8 text-slate-700 mb-2" />
                    <span>Your custom itinerary canvas is empty. Add points from Options A, B, or C above, or add custom spots manually.</span>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
                    {customCanvasWaypoints.map((wp, idx) => {
                      const isEditing = idx === editingIndex;
                      return (
                        <div
                          key={idx}
                          className="bg-slate-950/80 border border-slate-800 p-4 rounded-xl text-xs space-y-3"
                        >
                          {isEditing ? (
                            // Edit Form
                            <div className="space-y-3">
                              <div>
                                <label className="block text-slate-400 font-semibold mb-1">Spot Name</label>
                                <input
                                  type="text"
                                  value={editWpName}
                                  onChange={(e) => setEditWpName(e.target.value)}
                                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-slate-400 font-semibold mb-1">Time</label>
                                  <input
                                    type="text"
                                    value={editWpTime}
                                    onChange={(e) => setEditWpTime(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100"
                                  />
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-semibold mb-1">Cost (Rs)</label>
                                  <input
                                    type="number"
                                    value={editWpCost}
                                    onChange={(e) => setEditWpCost(parseInt(e.target.value) || 0)}
                                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-slate-400 font-semibold mb-1">Activity</label>
                                <textarea
                                  value={editWpActivity}
                                  onChange={(e) => setEditWpActivity(e.target.value)}
                                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 h-16 resize-none"
                                />
                              </div>
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => setEditingIndex(null)}
                                  className="px-3 py-1 bg-slate-900 hover:bg-slate-800 rounded-md border border-slate-800"
                                >
                                  Cancel
                                </button>
                                <button
                                  onClick={() => saveEditedWaypoint(idx)}
                                  className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-md font-semibold"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            // Default display
                            <div className="flex items-start justify-between gap-4">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="bg-slate-900 text-slate-400 font-bold px-2 py-0.5 rounded text-[9px] uppercase">
                                    Day {wp.day}
                                  </span>
                                  <span className="text-slate-500 font-medium">{wp.time}</span>
                                </div>
                                <strong className="block text-slate-200 font-bold">{wp.locationName}</strong>
                                <p className="text-slate-400 leading-relaxed">{wp.activity}</p>
                                <span className="inline-block text-emerald-400 font-bold">Rs. {wp.cost}</span>
                              </div>

                              {/* Controls */}
                              <div className="flex flex-col gap-2 shrink-0">
                                {/* Delete */}
                                <button
                                  onClick={() => removeWaypointFromCanvas(idx)}
                                  className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg"
                                  title="Delete stop"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                {/* Edit */}
                                <button
                                  onClick={() => startEditingWaypoint(idx)}
                                  className="p-1.5 text-slate-400 hover:bg-slate-800 rounded-lg"
                                  title="Edit details"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {/* Move Up */}
                                <button
                                  onClick={() => moveWaypoint(idx, "up")}
                                  disabled={idx === 0}
                                  className="p-1.5 text-slate-500 hover:bg-slate-850 disabled:opacity-30 rounded-lg"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                {/* Move Down */}
                                <button
                                  onClick={() => moveWaypoint(idx, "down")}
                                  disabled={idx === customCanvasWaypoints.length - 1}
                                  className="p-1.5 text-slate-500 hover:bg-slate-850 disabled:opacity-30 rounded-lg"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CONVERSATIONAL TRACKER */}
          {activeTab === "tracker" && (
            <div className="space-y-6">
              <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4 text-xs">
                <label className="font-semibold text-slate-400 shrink-0">Select Active Trip:</label>
                <select
                  value={selectedTripId}
                  onChange={(e) => handleSelectTrip(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-slate-100 focus:outline-none focus:border-blue-500 flex-1 max-w-sm"
                >
                  <option value="">-- Choose Trip Itinerary --</option>
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>{t.customerName}: {t.fromCity} to {t.toCity} ({t.waypoints.length} stops)</option>
                  ))}
                </select>
              </div>

              {activeTrip ? (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-stretch">
                  <div className="lg:col-span-3 space-y-6 flex flex-col">
                    <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-4 flex-1 min-h-[350px]">
                      <MapComponent waypoints={activeTrip.waypoints} activeIndex={activeTrip.currentMilestoneIndex} />
                    </div>

                    <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-4">
                      <h4 className="text-sm font-bold">Waypoint Milestone Board</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[220px] overflow-y-auto pr-1">
                        {activeTrip.waypoints.map((wp, idx) => {
                          const isActive = idx === activeTrip.currentMilestoneIndex;
                          const isCompleted = idx < activeTrip.currentMilestoneIndex || activeTrip.status === "completed";
                          return (
                            <div
                              key={idx}
                              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${isActive ? "bg-blue-500/10 border-blue-500 text-blue-200 font-semibold" : isCompleted ? "bg-emerald-950/15 border-emerald-900/50 text-emerald-400" : "bg-slate-950/40 border-slate-850 text-slate-500"}`}
                            >
                              <div className="truncate">
                                <span className="text-[9px] uppercase font-bold">Stop {idx + 1} (Day {wp.day})</span>
                                <strong className="block truncate mt-0.5">{wp.locationName}</strong>
                              </div>
                              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider">
                                {isCompleted ? "Visited" : isActive ? "Active" : "Locked"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-2 bg-slate-900/40 border border-slate-800 rounded-2xl flex flex-col h-[550px]">
                    <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
                      <div>
                        <h4 className="text-sm font-bold text-slate-200">Conversational Tracking Bot</h4>
                        <p className="text-[10px] text-slate-400">Milestone updates are derived from chat logs.</p>
                      </div>
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${activeTrip.status === "completed" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}`}>
                        {activeTrip.status}
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                      {activeTrip.chatHistory.map((msg, idx) => (
                        <div key={idx} className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}>
                          <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${msg.sender === "user" ? "bg-blue-600 text-white rounded-tr-none" : "bg-slate-950 border border-slate-800 text-slate-300 rounded-tl-none"}`}>
                            <p>{msg.message}</p>
                          </div>
                          <span className="text-[9px] text-slate-500 mt-1 px-1">{msg.timestamp}</span>
                        </div>
                      ))}
                    </div>

                    <div className="p-4 border-t border-slate-800 bg-slate-950/60 space-y-4 shrink-0">
                      {activeTrip.status !== "completed" && (
                        <div className="flex flex-wrap gap-2 text-[10px]">
                          <button
                            onClick={() => handleSendReply("Yes, I have arrived at the checkpoint!")}
                            className="bg-emerald-600/15 border border-emerald-900 text-emerald-400 hover:bg-emerald-600/20 active:bg-emerald-600/30 transition-colors rounded-lg px-3 py-1.5 font-semibold"
                          >
                            Yes, arrived
                          </button>
                          <button
                            onClick={() => handleSendReply("I am currently experiencing a delay.")}
                            className="bg-amber-600/15 border border-amber-900 text-amber-400 hover:bg-amber-600/20 active:bg-amber-600/30 transition-colors rounded-lg px-3 py-1.5 font-semibold"
                          >
                            No, delayed
                          </button>
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendReply();
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={userReplyText}
                          onChange={(e) => setUserReplyText(e.target.value)}
                          disabled={activeTrip.status === "completed"}
                          placeholder={activeTrip.status === "completed" ? "Trip completed!" : "Type reply to check-in..."}
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-blue-500 text-slate-200 disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={activeTrip.status === "completed" || !userReplyText.trim()}
                          className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 transition-colors text-white p-2.5 rounded-xl flex items-center justify-center shrink-0"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-96 border border-slate-800 border-dashed rounded-2xl flex flex-col items-center justify-center text-slate-500 text-xs">
                  <Compass className="w-8 h-8 text-slate-600 mb-2 animate-pulse" />
                  <span>Choose an active trip itinerary from the dropdown to load the map and check-in timeline.</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ADMIN */}
          {activeTab === "admin" && currentUser.role === "admin" && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <article className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 flex items-center gap-4">
                  <span className="p-3 bg-red-500/10 text-red-400 rounded-xl"><Users className="w-6 h-6" /></span>
                  <div>
                    <h3 className="text-2xl font-bold">{allUsers.length}</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">Total System Users</p>
                  </div>
                </article>
                <article className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 flex items-center gap-4">
                  <span className="p-3 bg-blue-500/10 text-blue-400 rounded-xl"><Compass className="w-6 h-6" /></span>
                  <div>
                    <h3 className="text-2xl font-bold">{allTrips.length}</h3>
                    <p className="text-xs text-slate-400 font-semibold mt-0.5">Total Generated Itineraries</p>
                  </div>
                </article>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-bold">User Database Accounts</h3>
                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                    {allUsers.map((u, idx) => (
                      <div key={idx} className="bg-slate-950 border border-slate-800 p-4 rounded-xl text-xs flex items-center justify-between">
                        <div>
                          <strong className="block text-slate-200">{u.username}</strong>
                          <span className="text-slate-400">{u.email}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9px] ${u.role === "admin" ? "bg-red-500/10 text-red-400" : "bg-blue-500/10 text-blue-400"}`}>
                          {u.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <h3 className="text-sm font-bold">All Platform Itineraries</h3>
                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-2">
                    {allTrips.map((t, idx) => (
                      <div key={idx} className="bg-slate-950 border border-slate-800 p-4 rounded-xl text-xs flex items-center justify-between gap-4">
                        <div className="truncate">
                          <strong className="block text-slate-200 truncate">{t.customerName}</strong>
                          <span className="text-slate-400">{t.fromCity} ➔ {t.toCity} ({t.waypoints.length} stops)</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[9px] shrink-0 ${t.status === "completed" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400"}`}>
                          {t.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
