"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { insforge, getAccessToken } from "@/lib/insforge";

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: "user" | "admin";
}

export interface CustomerProfile {
  id: string;
  createdBy: string;
  customerName: string;
  dob: string;
  age: number;
  phone: string;
  email: string;
  idType: string;
  idNum: string;
  idDocumentPath?: string;
  travelStyle?: string;
  foodPreferences?: string;
  accommodationPreferences?: string;
  accessibilityRequirements?: string;
  interests?: string;
  budgetRange?: string;
}

export interface Waypoint {
  day: number;
  time: string;
  locationName: string;
  latitude: number;
  longitude: number;
  activity: string;
  cost: number;
  status: "pending" | "active" | "completed";
}

export interface ChatMessage {
  sender: "system" | "user";
  message: string;
  timestamp: string;
}

export interface DetailedWaypoint {
  locationName: string;
  description: string;
  arrivalTime: string;
  recommendedDuration: string;
  distanceFromPrevious: string;
  travelTimeFromPrevious: string;
  entryFee: number;
  activityCost: number;
  foodCost: number;
  bestVisitingTime: string;
  tips: string;
  latitude: number;
  longitude: number;
  status: "pending" | "active" | "completed";
}

export interface DailyPlan {
  dayNumber: number;
  primarySchedule: DetailedWaypoint[];
  alternativeOptions: string[];
  breakfast: string;
  lunch: string;
  dinner: string;
  localSpecialties: string[];
  suggestedCafes: string[];
  dailySummary: string;
  totalDistance: string;
  totalTravelTime: string;
  estimatedDailyBudget: number;
  recommendedStay: string;
}

export interface SingleItinerary {
  tripBudget: {
    total: number;
    accommodation: number;
    transportation: number;
    food: number;
    activity: number;
  };
  packingRecommendations: string[];
  bestTimeToVisit: string;
  travelNotes: string;
  days: DailyPlan[];
}

export interface Trip {
  id: string;
  userId: string;
  customerName: string;
  fromCity: string;
  toCity: string;
  waypoints: Waypoint[];
  status: "draft" | "planned" | "booked" | "active" | "completed" | "archived" | "generating";
  currentMilestoneIndex: number;
  chatHistory: ChatMessage[];
  createdAt: string;
  budget: number;
  duration: number;
  itinerary?: SingleItinerary;
}

export interface PlannerChatMessage {
  sender: "system" | "user" | "bot";
  text: string;
  itinerary?: SingleItinerary;
}

export interface PlannerState {
  tripId: string | null;
  planFrom: string;
  planTo: string;
  planDays: number;
  planPromptText: string;
  plannerFeed: PlannerChatMessage[];
  activeItinerary: SingleItinerary | null;
  saveStatus: "Saved" | "Saving..." | "Unsaved" | "Generating..." | "";
  lastSavedAt: string | null;
  jobStartTime?: number | null;
  activeTemplate?: {
    id: string;
    name: string;
    travelStyle: string;
    duration: string;
    priority: string[];
  } | null;
}

interface VoyiqContextType {
  currentUser: UserProfile | null;
  loading: boolean;
  customers: CustomerProfile[];
  trips: Trip[];
  allUsers: UserProfile[];
  allTrips: Trip[];
  fetchData: (user?: UserProfile | null) => Promise<Trip[]>;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  toastMessage: string;
  showToast: (msg: string) => void;
  activeTab: "dashboard" | "profiles" | "planner" | "library" | "tracker" | "admin";
  setActiveTab: React.Dispatch<React.SetStateAction<"dashboard" | "profiles" | "planner" | "library" | "tracker" | "admin">>;
  activeTrip: Trip | null;
  setActiveTrip: React.Dispatch<React.SetStateAction<Trip | null>>;
  plannerState: PlannerState;
  setPlannerState: React.Dispatch<React.SetStateAction<PlannerState>>;
  loadTripIntoPlanner: (trip: Trip) => void;
  generateTrip: (queryText: string) => Promise<void>;
  retryGeneration: () => void;
  applyTemplate: (template: any) => void;
  refreshSession: () => Promise<void>;
  startNewChat: () => void;
}

const VoyiqContext = createContext<VoyiqContextType | undefined>(undefined);

const initialPlannerState: PlannerState = {
  tripId: null,
  planFrom: "Mumbai",
  planTo: "Delhi",
  planDays: 3,
  planPromptText: "",
  plannerFeed: [
    {
      sender: "bot",
      text: "Hello! Set your origin, destination, and days above. Then tell me what kind of experience you're looking for, and I'll generate a comprehensive daily itinerary.",
    }
  ],
  activeItinerary: null,
  saveStatus: "",
  lastSavedAt: null,
  jobStartTime: null,
  activeTemplate: null,
};

export function VoyiqProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allTrips, setAllTrips] = useState<Trip[]>([]);
  const [toastMessage, setToastMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"dashboard" | "profiles" | "planner" | "library" | "tracker" | "admin">("dashboard");
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [plannerState, setPlannerState] = useState<PlannerState>(initialPlannerState);

  // Persist tripId to localStorage
  useEffect(() => {
    if (plannerState.tripId) {
      localStorage.setItem("voyiq_active_trip_id", plannerState.tripId);
    } else {
      localStorage.removeItem("voyiq_active_trip_id");
    }
  }, [plannerState.tripId]);

  const startNewChat = useCallback(() => {
    setPlannerState({
      ...initialPlannerState,
      // Preserve the defaults but reset trip ID, chat history, itinerary
    });
  }, []);

  const loadTripIntoPlanner = useCallback((trip: Trip) => {
    setPlannerState({
      tripId: trip.id,
      planFrom: trip.fromCity,
      planTo: trip.toCity,
      planDays: trip.duration || 3,
      planPromptText: "",
      plannerFeed: trip.chatHistory && trip.chatHistory.length > 0
        ? trip.chatHistory.map(msg => ({ sender: msg.sender === "system" ? "bot" : msg.sender as any, text: msg.message }))
        : [
          {
            sender: "bot",
            text: `Restored workspace for ${trip.fromCity} to ${trip.toCity}.`
          }
        ],
      activeItinerary: trip.itinerary || null,
      saveStatus: trip.status === "generating" ? "Generating..." : "Saved",
      lastSavedAt: trip.createdAt,
      jobStartTime: trip.status === "generating" ? Date.now() : null,
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  }, []);

  const fetchData = useCallback(async (userToFetch?: UserProfile | null) => {
    const user = userToFetch || currentUser;
    if (!user) return [];
    try {
      // Create promises for parallel execution
      const customersPromise = insforge.database.from("customers").select("*").eq("created_by", user.id);
      const tripsPromise = insforge.database.from("trips").select("*").eq("user_id", user.id).order('created_at', { ascending: false });

      const [custSnapRes, tripSnapRes] = await Promise.all([customersPromise, tripsPromise]);
      if (custSnapRes.error) {
        console.error("Customers Fetch Error:", custSnapRes.error);
      }
      if (tripSnapRes.error) {
        console.error("Trips Fetch Error:", tripSnapRes.error);
      }

      const custSnap = custSnapRes.data || [];
      const tripSnap = tripSnapRes.data || [];

      setCustomers(custSnap.map((doc: any) => ({
        id: doc.id,
        createdBy: doc.created_by,
        customerName: doc.customer_name,
        dob: doc.dob,
        age: doc.age || 0,
        phone: doc.phone,
        email: doc.email,
        idType: doc.id_type,
        idNum: doc.id_num,
        idDocumentPath: doc.id_document_path,
        travelStyle: doc.travel_style,
        foodPreferences: doc.food_preferences,
        accommodationPreferences: doc.accommodation_preferences,
        accessibilityRequirements: doc.accessibility_requirements,
        interests: doc.interests,
        budgetRange: doc.budget_range,
      })));

      const formattedTrips = tripSnap.map((doc: any) => ({
        id: doc.id,
        userId: doc.user_id,
        customerName: doc.customer_name,
        fromCity: doc.from_city,
        toCity: doc.to_city,
        waypoints: doc.waypoints,
        status: doc.status,
        currentMilestoneIndex: doc.current_milestone_index,
        chatHistory: doc.chat_history || [],
        createdAt: doc.created_at || "",
        budget: doc.budget || 0,
        duration: doc.duration || 0,
        itinerary: doc.itinerary,
      }));
      setTrips(formattedTrips);

      if (user.role === "admin") {
        const allUsersPromise = insforge.database.from("users").select("*");
        const allTripsPromise = insforge.database.from("trips").select("*").order('created_at', { ascending: false });

        const [usersSnapRes, allTripsSnapRes] = await Promise.all([allUsersPromise, allTripsPromise]);

        setAllUsers(usersSnapRes.data || []);
        setAllTrips((allTripsSnapRes.data || []).map((doc: any) => ({
          id: doc.id,
          userId: doc.user_id,
          customerName: doc.customer_name,
          fromCity: doc.from_city,
          toCity: doc.to_city,
          waypoints: doc.waypoints,
          status: doc.status,
          currentMilestoneIndex: doc.current_milestone_index,
          chatHistory: doc.chat_history || [],
          createdAt: doc.created_at || "",
          budget: doc.budget || 0,
          duration: doc.duration || 0,
          itinerary: doc.itinerary,
        })));
      }
      return formattedTrips;
    } catch (err) {
      console.error("Data Fetch Error:", err);
      return [];
    }
  }, [currentUser]);

  const resolveUserProfile = useCallback(async (authUser: { id: string; email?: string | null; profile?: { name?: string } | null }) => {
    let profile: UserProfile = {
      id: authUser.id,
      email: authUser.email || "",
      username: authUser.profile?.name || "User",
      role: "user",
    };
    try {
      const { data: profileSnapshot, error: profileError } = await insforge.database.from("users").select("*").eq("id", authUser.id).single();
      if (profileError && (profileError as any).code !== "PGRST116") {
        console.error("Resolve User Profile Error:", profileError);
      }
      if (profileSnapshot) {
        profile = {
          ...profile,
          username: profileSnapshot.username || profile.username,
          role: profileSnapshot.role === "admin" ? "admin" : "user",
        };
      }
    } catch (error) {
      console.error(error);
    }
    return profile;
  }, []);

  const hydrateAuth = useCallback(async (authUserObj?: any) => {
    try {
      let authUser = authUserObj;
      if (!authUser) {
        const { data, error } = await insforge.auth.getCurrentUser();
        if (error || !data?.user) {
          setCurrentUser(null);
          return;
        }
        authUser = data.user;
      }

      const profile = await resolveUserProfile(authUser);
      setCurrentUser(profile);

      const userTrips = await fetchData(profile);

      // Auto-restore workspace
      const savedTripId = localStorage.getItem("voyiq_active_trip_id");
      if (savedTripId && userTrips) {
        const trip = userTrips.find((t: Trip) => t.id === savedTripId);
        if (trip) loadTripIntoPlanner(trip);
      }
    } catch (err) {
      console.error("Hydrate Auth Error:", err);
      setCurrentUser(null);
    } finally {
      setLoading(false);
    }
  }, [fetchData, resolveUserProfile, loadTripIntoPlanner]);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    await hydrateAuth();
  }, [hydrateAuth]);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => setLoading(false), 5000);
    void hydrateAuth().finally(() => clearTimeout(fallbackTimer));
    return () => clearTimeout(fallbackTimer);
  }, [hydrateAuth]);

  // Generation Methods
  const generateTrip = useCallback(async (queryText: string) => {
    if (!currentUser) return showToast("You must be logged in.");
    if (trips.some(t => t.status === "generating" && t.id !== plannerState.tripId)) {
      return showToast("Another trip is currently generating. Please wait.");
    }

    const updatedFeed: PlannerChatMessage[] = [
      ...plannerState.plannerFeed,
      { sender: "user", text: queryText }
    ];

    setPlannerState(prev => ({
      ...prev,
      plannerFeed: updatedFeed,
      planPromptText: "",
      saveStatus: "Generating...",
      jobStartTime: Date.now()
    }));

    try {
      let activeId = plannerState.tripId;

      // 1. Ensure we have a Trip document first
      if (!activeId) {
        const newTripData = {
          user_id: currentUser.id,
          customer_name: "Draft Trip",
          from_city: plannerState.planFrom,
          to_city: plannerState.planTo,
          waypoints: [],
          status: "draft",
          current_milestone_index: 0,
          chat_history: updatedFeed.map(msg => ({ sender: msg.sender === "bot" ? "system" : msg.sender, message: msg.text, timestamp: new Date().toISOString() })),
          budget: 0,
          duration: plannerState.planDays,
        };
        const { data } = await insforge.database.from("trips").insert([newTripData]).select().single();
        if (data) activeId = data.id;
      }

      if (!activeId) throw new Error("Could not create/find trip record.");
      setPlannerState(prev => ({ ...prev, tripId: activeId }));

      // 2. Trigger Fire-and-Forget Job
      const token = await getAccessToken();

      const res = await fetch("/api/generate-trip", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          tripId: activeId,
          fromCity: plannerState.planFrom,
          toCity: plannerState.planTo,
          days: plannerState.planDays,
          interests: queryText,
          history: updatedFeed,
          previousOptions: plannerState.activeItinerary,
          templateData: plannerState.activeTemplate,
        })
      });

      const resData = await res.json();
      if (!resData.success) {
        throw new Error(resData.error || "Generation request failed");
      }
    } catch (err: any) {
      setPlannerState(prev => ({
        ...prev,
        saveStatus: "Unsaved",
        jobStartTime: null,
        plannerFeed: [...prev.plannerFeed, { sender: "bot", text: `Error starting background job: ${err.message}` }]
      }));
    }
  }, [currentUser, plannerState, trips, showToast]);

  const retryGeneration = useCallback(() => {
    setPlannerState(prev => ({ ...prev, saveStatus: "Unsaved", jobStartTime: null }));
    showToast("Generation timed out. You can now submit another prompt.");
  }, [showToast]);

  // Background Polling Effect
  useEffect(() => {
    if (plannerState.saveStatus !== "Generating..." || !plannerState.tripId) return;

    const interval = setInterval(async () => {
      try {
        const { data: trip } = await insforge.database.from("trips").select("*").eq("id", plannerState.tripId).single();

        if (trip && trip.status !== "generating") {
          // Job complete!
          setPlannerState(prev => ({
            ...prev,
            saveStatus: "Saved",
            jobStartTime: null,
            activeItinerary: trip.itinerary,
            plannerFeed: trip.chat_history.map((msg: any) => ({
              sender: msg.sender === "system" ? "bot" : msg.sender,
              text: msg.message
            }))
          }));
          fetchData(); // Refresh library
          showToast("Itinerary generation complete!");
        } else {
          // Check timeout
          if (plannerState.jobStartTime && (Date.now() - plannerState.jobStartTime > 30000)) {
            // Revert stuck state
            await insforge.database.from("trips").update({ status: "draft" }).eq("id", plannerState.tripId);
            retryGeneration();
          }
        }
      } catch (err) {
        console.error("Polling error", err);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [plannerState.saveStatus, plannerState.tripId, plannerState.jobStartTime, fetchData, retryGeneration, showToast]);

  const applyTemplate = useCallback((template: any) => {
    setPlannerState(prev => ({
      ...prev,
      activeTemplate: template,
      planPromptText: template.prompt,
      planDays: parseInt(template.duration) || prev.planDays,
    }));
    setActiveTab("planner");
  }, []);

  return (
    <VoyiqContext.Provider value={{
      currentUser,
      loading,
      customers,
      trips,
      allUsers,
      allTrips,
      fetchData,
      setCurrentUser,
      toastMessage,
      showToast,
      activeTab,
      setActiveTab,
      activeTrip,
      setActiveTrip,
      plannerState,
      setPlannerState,
      loadTripIntoPlanner,
      generateTrip,
      retryGeneration,
      applyTemplate,
      refreshSession,
      startNewChat,
    }}>
      {children}
    </VoyiqContext.Provider>
  );
}

export function useVoyiq() {
  const context = useContext(VoyiqContext);
  if (context === undefined) {
    throw new Error("useVoyiq must be used within a VoyiqProvider");
  }
  return context;
}
