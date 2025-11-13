import {
  db,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  Timestamp,
  setDoc
} from "../config/firebase";

export type UserRole = "patient" | "clinic";

export interface UserProfile {
  id: string; // Firebase Auth UID
  email: string;
  role: UserRole;
  clinicId?: string; // Only for clinic users
  displayName?: string;
  latitude?: number; // User's current location
  longitude?: number; // User's current location
  createdAt?: Date;
}

export interface Clinic {
  id?: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  latitude: number;
  longitude: number;
  operatingHours: string;
  verified: boolean;
  ownerId?: string; // Firebase Auth UID of the clinic owner
  createdAt?: Date;
}

export interface PatientMedication {
  id?: string;
  userId: string; // Patient's Firebase Auth UID
  name: string;
  dosage: string;
  times: string[];
  startDate: string;
  duration: string;
  color: string;
  reminderEnabled: boolean;
  currentSupply: number;
  totalSupply: number;
  refillAt: number;
  refillReminder: boolean;
  lastRefillDate?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DoseHistory {
  id?: string;
  userId: string; // Patient's Firebase Auth UID
  medicationId: string;
  medicationName: string;
  timestamp: string;
  taken: boolean;
  createdAt?: Date;
}

export interface ClinicInventory {
  id?: string;
  clinicId: string;
  medicineName: string;
  dosage: string;
  quantity: number;
  price?: number;
  category?: string;
  stockStatus?: string;
  barcode?: string;
  lastUpdated?: Date;
}

// Helper function to calculate distance between two coordinates (Haversine formula)
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radius of the Earth in kilometers
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c; // Distance in kilometers
  return Math.round(distance * 10) / 10; // Round to 1 decimal place
}

export interface MedicineLocation {
  clinic: Clinic;
  inventory: ClinicInventory;
  distance?: number;
}

// User Profile Management
export async function createUserProfile(
  userId: string,
  email: string,
  role: UserRole,
  displayName?: string,
  clinicId?: string
): Promise<UserProfile> {
  try {
    console.log("createUserProfile called with:", { userId, email, role, displayName, clinicId });

    const userProfile: UserProfile = {
      id: userId,
      email,
      role,
      displayName,
      clinicId,
      createdAt: new Date(),
    };

    console.log("Creating user profile document in Firestore...");
    const userRef = doc(db, "users", userId);

    // Build data object without undefined values (Firestore doesn't support undefined)
    const dataToSave: any = {
      id: userId,
      email,
      role,
      createdAt: Timestamp.now(),
    };

    // Only add optional fields if they have values
    if (displayName) {
      dataToSave.displayName = displayName;
    }

    if (clinicId) {
      dataToSave.clinicId = clinicId;
    }

    console.log("Data to save:", dataToSave);
    await setDoc(userRef, dataToSave);

    console.log("User profile saved successfully to Firestore!");

    return userProfile;
  } catch (error) {
    console.error("Error creating user profile:", error);
    throw error;
  }
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  try {
    const userRef = doc(db, "users", userId);
    const userDoc = await getDoc(userRef);

    if (userDoc.exists()) {
      const data = userDoc.data();
      return {
        id: userDoc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
      } as UserProfile;
    }

    return null;
  } catch (error) {
    console.error("Error getting user profile:", error);
    return null;
  }
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<UserProfile>
): Promise<void> {
  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, updates);
  } catch (error) {
    console.error("Error updating user profile:", error);
    throw error;
  }
}

// Clinic Management
export async function createClinic(clinic: Omit<Clinic, "id" | "createdAt">): Promise<Clinic> {
  try {
    const clinicsRef = collection(db, "clinics");
    const docRef = await addDoc(clinicsRef, {
      ...clinic,
      createdAt: Timestamp.now(),
    });
    return {
      id: docRef.id,
      ...clinic,
      createdAt: new Date(),
    };
  } catch (error) {
    console.error("Error creating clinic:", error);
    throw error;
  }
}

export async function getClinics(): Promise<Clinic[]> {
  try {
    const clinicsRef = collection(db, "clinics");
    const snapshot = await getDocs(clinicsRef);
    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
      } as Clinic;
    });
  } catch (error) {
    console.error("Error getting clinics:", error);
    return [];
  }
}

export async function getClinicById(clinicId: string): Promise<Clinic | null> {
  try {
    const clinicRef = doc(db, "clinics", clinicId);
    const clinicSnap = await getDoc(clinicRef);

    if (clinicSnap.exists()) {
      return {
        id: clinicSnap.id,
        ...clinicSnap.data(),
      } as Clinic;
    }

    return null;
  } catch (error) {
    console.error("Error getting clinic by ID:", error);
    return null;
  }
}

export async function updateClinic(clinicId: string, updates: Partial<Clinic>): Promise<void> {
  try {
    const clinicRef = doc(db, "clinics", clinicId);
    await updateDoc(clinicRef, updates);
  } catch (error) {
    console.error("Error updating clinic:", error);
    throw error;
  }
}

// Clinic Inventory Management
export async function addInventoryItem(
  item: Omit<ClinicInventory, "id" | "lastUpdated">
): Promise<ClinicInventory> {
  try {
    const inventoryRef = collection(db, "clinicInventory");

    // Filter out undefined values
    const cleanedItem = Object.fromEntries(
      Object.entries(item).filter(([_, value]) => value !== undefined)
    );

    const docRef = await addDoc(inventoryRef, {
      ...cleanedItem,
      lastUpdated: Timestamp.now(),
    });
    return {
      id: docRef.id,
      ...item,
      lastUpdated: new Date(),
    };
  } catch (error) {
    console.error("Error adding inventory item:", error);
    throw error;
  }
}

export async function getClinicInventory(clinicId: string): Promise<ClinicInventory[]> {
  try {
    const inventoryRef = collection(db, "clinicInventory");
    const q = query(inventoryRef, where("clinicId", "==", clinicId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        lastUpdated: data.lastUpdated?.toDate(),
      } as ClinicInventory;
    });
  } catch (error) {
    console.error("Error getting clinic inventory:", error);
    return [];
  }
}

export async function updateInventoryItem(
  itemId: string,
  updates: Partial<ClinicInventory>
): Promise<void> {
  try {
    const itemRef = doc(db, "clinicInventory", itemId);
    await updateDoc(itemRef, {
      ...updates,
      lastUpdated: Timestamp.now(),
    });
  } catch (error) {
    console.error("Error updating inventory item:", error);
    throw error;
  }
}

export async function deleteInventoryItem(itemId: string): Promise<void> {
  try {
    const itemRef = doc(db, "clinicInventory", itemId);
    await deleteDoc(itemRef);
  } catch (error) {
    console.error("Error deleting inventory item:", error);
    throw error;
  }
}

// Search for medicine by name
export async function searchMedicineInClinics(
  medicineName: string
): Promise<MedicineLocation[]> {
  try {
    const inventoryRef = collection(db, "clinicInventory");
    const snapshot = await getDocs(inventoryRef);
    
    // Filter by medicine name (case-insensitive) and quantity > 0
    const inventoryItems = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          lastUpdated: data.lastUpdated?.toDate(),
        } as ClinicInventory;
      })
      .filter((item) => 
        item.medicineName.toLowerCase().includes(medicineName.toLowerCase()) && 
        item.quantity > 0
      );

    const locations: MedicineLocation[] = [];

    for (const item of inventoryItems) {
      try {
        const clinicRef = doc(db, "clinics", item.clinicId);
        const clinicDoc = await getDoc(clinicRef);
        if (clinicDoc.exists()) {
          const clinicData = clinicDoc.data();
          locations.push({
            clinic: {
              id: clinicDoc.id,
              ...clinicData,
              createdAt: clinicData.createdAt?.toDate(),
            } as Clinic,
            inventory: item,
          });
        }
      } catch (error) {
        console.error("Error fetching clinic for inventory item:", error);
      }
    }

    return locations;
  } catch (error) {
    console.error("Error searching medicine in clinics:", error);
    return [];
  }
}

// Find nearby clinics with specific medicine
export async function findNearbyMedicine(
  medicineName: string,
  userLat: number,
  userLon: number,
  maxDistance: number = 50 // km
): Promise<MedicineLocation[]> {
  try {
    const locations = await searchMedicineInClinics(medicineName);

    // Calculate distances and filter by maxDistance
    const locationsWithDistance = locations
      .map((location) => ({
        ...location,
        distance: calculateDistance(
          userLat,
          userLon,
          location.clinic.latitude,
          location.clinic.longitude
        ),
      }))
      .filter((location) => location.distance <= maxDistance)
      .sort((a, b) => a.distance - b.distance);

    return locationsWithDistance;
  } catch (error) {
    console.error("Error finding nearby medicine:", error);
    return [];
  }
}

// ==================== PATIENT MEDICATION FUNCTIONS ====================

// Add patient medication
export async function addPatientMedication(
  medication: Omit<PatientMedication, "id" | "createdAt" | "updatedAt">
): Promise<string> {
  try {
    const medicationsRef = collection(db, "patientMedications");

    // Filter out undefined values
    const cleanedMedication = Object.fromEntries(
      Object.entries(medication).filter(([_, value]) => value !== undefined)
    );

    const docRef = await addDoc(medicationsRef, {
      ...cleanedMedication,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    console.log("Patient medication added with ID:", docRef.id);
    return docRef.id;
  } catch (error) {
    console.error("Error adding patient medication:", error);
    throw error;
  }
}

// Get patient medications
export async function getPatientMedications(
  userId: string
): Promise<PatientMedication[]> {
  try {
    const medicationsRef = collection(db, "patientMedications");
    const q = query(medicationsRef, where("userId", "==", userId));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      } as PatientMedication;
    });
  } catch (error) {
    console.error("Error getting patient medications:", error);
    return [];
  }
}

// Update patient medication
export async function updatePatientMedication(
  medicationId: string,
  updates: Partial<PatientMedication>
): Promise<void> {
  try {
    const medicationRef = doc(db, "patientMedications", medicationId);
    await updateDoc(medicationRef, {
      ...updates,
      updatedAt: Timestamp.now(),
    });
    console.log("Patient medication updated:", medicationId);
  } catch (error) {
    console.error("Error updating patient medication:", error);
    throw error;
  }
}

// Delete patient medication
export async function deletePatientMedication(
  medicationId: string
): Promise<void> {
  try {
    const medicationRef = doc(db, "patientMedications", medicationId);
    await deleteDoc(medicationRef);
    console.log("Patient medication deleted:", medicationId);
  } catch (error) {
    console.error("Error deleting patient medication:", error);
    throw error;
  }
}

// ==================== DOSE HISTORY FUNCTIONS ====================

// Record dose taken
export async function recordDoseHistory(
  dose: Omit<DoseHistory, "id" | "createdAt">
): Promise<string> {
  try {
    const historyRef = collection(db, "doseHistory");
    const docRef = await addDoc(historyRef, {
      ...dose,
      createdAt: Timestamp.now(),
    });
    console.log("Dose history recorded with ID:", docRef.id);
    return docRef.id;
  } catch (error) {
    console.error("Error recording dose history:", error);
    throw error;
  }
}

// Get dose history for a patient
export async function getPatientDoseHistory(
  userId: string
): Promise<DoseHistory[]> {
  try {
    const historyRef = collection(db, "doseHistory");
    const q = query(historyRef, where("userId", "==", userId));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
      } as DoseHistory;
    });
  } catch (error) {
    console.error("Error getting dose history:", error);
    return [];
  }
}

// Get dose history for a specific medication
export async function getMedicationDoseHistory(
  userId: string,
  medicationId: string
): Promise<DoseHistory[]> {
  try {
    const historyRef = collection(db, "doseHistory");
    const q = query(
      historyRef,
      where("userId", "==", userId),
      where("medicationId", "==", medicationId)
    );
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
      } as DoseHistory;
    });
  } catch (error) {
    console.error("Error getting medication dose history:", error);
    return [];
  }
}
