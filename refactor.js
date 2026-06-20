const fs = require('fs');
let code = fs.readFileSync('src/app/page.tsx', 'utf-8');

// 1. Imports
code = code.replace(/import\s*\{[^}]*\}\s*from\s*"firebase\/auth";/m, '');
code = code.replace(/import\s*\{[^}]*\}\s*from\s*"firebase\/firestore";/m, '');
code = code.replace(/import \{ auth, db \} from "@\/lib\/firebaseClient";/m, 'import { insforge } from "@/lib/insforge";');

// 2. Types
code = code.replace(/uid: string;/g, 'id: string;');
// But be careful not to replace `uuid` or similar. `uid` -> `id` in UserProfile is done via regex.

// 3. fetchData
const fetchDataOld = `    try {
      // Load customers
      const qCust = query(collection(db, "customers"), where("createdBy", "==", user.uid));
      const custSnap = await getDocs(qCust);
      const custsList: CustomerProfile[] = [];
      custSnap.forEach((doc) => {
        custsList.push({ id: doc.id, ...doc.data() } as CustomerProfile);
      });
      setCustomers(custsList);

      // Load trips
      const qTrip = query(collection(db, "trips"), where("userId", "==", user.uid));
      const tripSnap = await getDocs(qTrip);
      const tripsList: Trip[] = [];
      tripSnap.forEach((doc) => {
        tripsList.push({ id: doc.id, ...doc.data() } as Trip);
      });
      setTrips(tripsList);

      if (user.role === "admin") {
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
    } catch (err) {`;

const fetchDataNew = `    try {
      // Load customers
      const { data: custSnap } = await insforge.from("customers").select("*").eq("created_by", user.id);
      setCustomers((custSnap || []).map((doc: any) => ({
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
      })));

      // Load trips
      const { data: tripSnap } = await insforge.from("trips").select("*").eq("user_id", user.id);
      setTrips((tripSnap || []).map((doc: any) => ({
        id: doc.id,
        userId: doc.user_id,
        customerName: doc.customer_name,
        fromCity: doc.from_city,
        toCity: doc.to_city,
        waypoints: doc.waypoints,
        status: doc.status,
        currentMilestoneIndex: doc.current_milestone_index,
      })));

      if (user.role === "admin") {
        // Load all users
        const { data: usersSnap } = await insforge.from("users").select("*");
        setAllUsers(usersSnap || []);

        // Load all trips
        const { data: allTripsSnap } = await insforge.from("trips").select("*");
        setAllTrips((allTripsSnap || []).map((doc: any) => ({
          id: doc.id,
          userId: doc.user_id,
          customerName: doc.customer_name,
          fromCity: doc.from_city,
          toCity: doc.to_city,
          waypoints: doc.waypoints,
          status: doc.status,
          currentMilestoneIndex: doc.current_milestone_index,
        })));
      }
    } catch (err) {`;
code = code.replace(fetchDataOld, fetchDataNew);

// 4. auth state listener
const authListenerOld = `  // Firebase listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setLoading(false);
        return;
      }

      let profile: UserProfile = {
        uid: fbUser.uid,
        email: fbUser.email || "",
        username: fbUser.displayName || "User",
        role: "user",
      };
      try {
        const [profileSnapshot, tokenResult] = await Promise.all([
          getDoc(doc(db, "users", fbUser.uid)),
          fbUser.getIdTokenResult(),
        ]);
        profile = {
          ...profile,
          username: profileSnapshot.data()?.username || profile.username,
          role: tokenResult.claims.admin === true ? "admin" : "user",
        };
      } catch (error) {
        console.error(error);
      }
      setCurrentUser(profile);
      setLoading(false);
      await fetchData(profile);
    });
    return () => unsubscribe();
  }, [fetchData]);`;

const authListenerNew = `  // InsForge listener
  useEffect(() => {
    const { data: { subscription } } = insforge.auth.onAuthStateChange(async (event, session) => {
      const fbUser = session?.user;
      if (!fbUser) {
        setCurrentUser(null);
        setLoading(false);
        return;
      }

      let profile: UserProfile = {
        id: fbUser.id,
        email: fbUser.email || "",
        username: fbUser.user_metadata?.username || "User",
        role: "user",
      };
      try {
        const { data: profileSnapshot } = await insforge.from("users").select("*").eq("id", fbUser.id).single();
        if (profileSnapshot) {
          profile = {
            ...profile,
            username: profileSnapshot.username || profile.username,
            role: profileSnapshot.role || "user",
          };
        }
      } catch (error) {
        console.error(error);
      }
      setCurrentUser(profile);
      setLoading(false);
      await fetchData(profile);
    });
    return () => { subscription.unsubscribe(); };
  }, [fetchData]);`;
code = code.replace(authListenerOld, authListenerNew);

// 5. Auth Handlers
const authHandlersOld = `    try {
      if (authMode === "register") {
        const cred = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        const profile: UserProfile = {
          uid: cred.user.uid,
          email: authEmail,
          username: authUsername || "Traveler",
          role: "user",
        };
        await setDoc(doc(db, "users", cred.user.uid), profile);
        setCurrentUser(profile);
        showToast("Account created successfully!");
      } else {
        const cred = await signInWithEmailAndPassword(auth, authEmail, authPassword);
        const [profileSnapshot, tokenResult] = await Promise.all([
          getDoc(doc(db, "users", cred.user.uid)),
          cred.user.getIdTokenResult(),
        ]);
        if (profileSnapshot.exists()) {
          const data = profileSnapshot.data();
          setCurrentUser({
            uid: cred.user.uid,
            email: authEmail,
            username: data.username || "User",
            role: tokenResult.claims.admin === true ? "admin" : "user",
          });
        } else {
          setCurrentUser({
            uid: cred.user.uid,
            email: authEmail,
            username: "User",
            role: tokenResult.claims.admin === true ? "admin" : "user",
          });
        }
        showToast("Signed in successfully!");
      }
    } catch (error: unknown) {`;

const authHandlersNew = `    try {
      if (authMode === "register") {
        const { data: cred, error } = await insforge.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { data: { username: authUsername || "Traveler" } }
        });
        if (error) throw error;
        if (!cred.user) throw new Error("No user returned");
        const profile: UserProfile = {
          id: cred.user.id,
          email: authEmail,
          username: authUsername || "Traveler",
          role: "user",
        };
        await insforge.from("users").upsert({
          id: cred.user.id,
          email: profile.email,
          username: profile.username,
          role: profile.role
        });
        setCurrentUser(profile);
        showToast("Account created successfully!");
      } else {
        const { data: cred, error } = await insforge.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        if (!cred.user) throw new Error("No user returned");
        
        const { data: profileSnapshot } = await insforge.from("users").select("*").eq("id", cred.user.id).single();
        if (profileSnapshot) {
          setCurrentUser({
            id: cred.user.id,
            email: authEmail,
            username: profileSnapshot.username || "User",
            role: profileSnapshot.role || "user",
          });
        } else {
          setCurrentUser({
            id: cred.user.id,
            email: authEmail,
            username: "User",
            role: "user",
          });
        }
        showToast("Signed in successfully!");
      }
    } catch (error: any) {`;
code = code.replace(authHandlersOld, authHandlersNew);

// 6. Logout
code = code.replace(/await signOut\(auth\);/g, 'await insforge.auth.signOut();');

// 7. getIdToken
code = code.replace(/const token = await auth\.currentUser\?\.getIdToken\(\);/g, 'const token = (await insforge.auth.getSession()).data.session?.access_token;');

// 8. Add customer
const addCustOld = `      const newCust = {
        createdBy: currentUser?.uid,
        customerName: custName,
        dob: custDob,
        age,
        phone: custPhone,
        email: custEmail,
        idType: custIdType,
        idNum: custIdNum,
        idDocumentPath: uploadedDocumentPath,
      };
      await addDoc(collection(db, "customers"), newCust);`;
const addCustNew = `      const newCust = {
        created_by: currentUser?.id,
        customer_name: custName,
        dob: custDob,
        age,
        phone: custPhone,
        email: custEmail,
        id_type: custIdType,
        id_num: custIdNum,
        id_document_path: uploadedDocumentPath,
      };
      await insforge.from("customers").insert(newCust);`;
code = code.replace(addCustOld, addCustNew);

// 9. uid references
code = code.replace(/currentUser\?\.uid/g, 'currentUser?.id');

// 10. Add trip
const addTripOld = `      const newTrip = {
        userId: currentUser.uid,
        customerName: selectedCustomerProfile?.customerName || "Unknown Traveler",
        fromCity: planFrom,
        toCity: planTo,
        waypoints: customCanvasWaypoints,
        status: "active",
        currentMilestoneIndex: 0,
        createdAt: new Date().toISOString(),
      };
      const docRef = await addDoc(collection(db, "trips"), newTrip);
      
      const newTripObj: Trip = { id: docRef.id, ...newTrip } as Trip;`;
const addTripNew = `      const newTrip = {
        user_id: currentUser.id,
        customer_name: selectedCustomerProfile?.customerName || "Unknown Traveler",
        from_city: planFrom,
        to_city: planTo,
        waypoints: customCanvasWaypoints,
        status: "active",
        current_milestone_index: 0,
      };
      const { data: inserted, error: insertError } = await insforge.from("trips").insert(newTrip).select().single();
      if (insertError) throw insertError;
      
      const newTripObj: Trip = { 
        id: inserted.id, 
        userId: inserted.user_id,
        customerName: inserted.customer_name,
        fromCity: inserted.from_city,
        toCity: inserted.to_city,
        waypoints: inserted.waypoints,
        status: inserted.status,
        currentMilestoneIndex: inserted.current_milestone_index
      } as Trip;`;
code = code.replace(addTripOld, addTripNew);

// 11. Complete Waypoint
const updateWpOld = `      const docRef = doc(db, "trips", activeTrip.id);
      await updateDoc(docRef, {
        waypoints: updatedWaypoints,
        currentMilestoneIndex: isLastWp ? updatedIndex : updatedIndex + 1,
        status: isLastWp ? "completed" : activeTrip.status,
      });`;
const updateWpNew = `      const { error: updateError } = await insforge.from("trips").update({
        waypoints: updatedWaypoints,
        current_milestone_index: isLastWp ? updatedIndex : updatedIndex + 1,
        status: isLastWp ? "completed" : activeTrip.status,
      }).eq("id", activeTrip.id);
      if (updateError) throw updateError;`;
code = code.replace(updateWpOld, updateWpNew);

fs.writeFileSync('src/app/page.tsx', code);
console.log('Refactor complete!');
