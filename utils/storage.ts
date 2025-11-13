import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  addPatientMedication,
  updatePatientMedication,
  deletePatientMedication,
  recordDoseHistory,
  getPatientMedications,
  getPatientDoseHistory,
} from "./firebaseService";
import { getCurrentUser } from "./authService";
import { scheduleRefillReminder } from "./notifications";

const MEDICATIONS_KEY = "@medications";
const DOSE_HISTORY_KEY = "@dose_history";

export interface Medication {
  id: string;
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
}

export interface LocalDoseHistory {
  id: string;
  medicationId: string;
  timestamp: string;
  taken: boolean;
  scheduledTime?: string;
}

export async function getMedications(): Promise<Medication[]> {
  try {
    // First, get from local storage
    const data = await AsyncStorage.getItem(MEDICATIONS_KEY);
    let localMedications: Medication[] = data ? JSON.parse(data) : [];

    // Always sync from Firebase to keep data up-to-date
    const user = getCurrentUser();
    if (user) {
      try {
        const firebaseMedications = await getPatientMedications(user.uid);

        // Convert Firebase medications to local format
        const syncedMedications: Medication[] = firebaseMedications.map((med) => ({
          id: med.id,
          name: med.name,
          dosage: med.dosage,
          times: med.times,
          startDate: med.startDate,
          duration: med.duration,
          color: med.color,
          reminderEnabled: med.reminderEnabled,
          currentSupply: med.currentSupply,
          totalSupply: med.totalSupply,
          refillAt: med.refillAt,
          refillReminder: med.refillReminder,
          lastRefillDate: med.lastRefillDate,
        }));

        // Always update local storage with Firebase data (Firebase is source of truth)
        await AsyncStorage.setItem(MEDICATIONS_KEY, JSON.stringify(syncedMedications));
        console.log(`✅ Synced ${syncedMedications.length} medications from Firebase to Local Storage`);
        return syncedMedications;
      } catch (firebaseError) {
        console.error("❌ Error syncing from Firebase:", firebaseError);
        // Fall back to local data if Firebase sync fails
        console.log(`📱 Using ${localMedications.length} medications from Local Storage (offline mode)`);
      }
    }

    return localMedications;
  } catch (error) {
    console.error("Error getting medications:", error);
    return [];
  }
}

export async function addMedication(medication: Medication): Promise<void> {
  try {
    // Save to AsyncStorage (local)
    const medications = await getMedications();
    medications.push(medication);
    await AsyncStorage.setItem(MEDICATIONS_KEY, JSON.stringify(medications));

    // Save to Firebase (cloud)
    const user = getCurrentUser();
    if (user) {
      try {
        await addPatientMedication({
          userId: user.uid,
          name: medication.name,
          dosage: medication.dosage,
          times: medication.times,
          startDate: medication.startDate,
          duration: medication.duration,
          color: medication.color,
          reminderEnabled: medication.reminderEnabled,
          currentSupply: medication.currentSupply,
          totalSupply: medication.totalSupply,
          refillAt: medication.refillAt,
          refillReminder: medication.refillReminder,
          lastRefillDate: medication.lastRefillDate,
        });
        console.log("Medication saved to Firebase");
      } catch (firebaseError) {
        console.error("Error saving to Firebase:", firebaseError);
        // Don't throw - local save succeeded
      }
    }
  } catch (error) {
    console.error("Error adding medication:", error);
    throw error;
  }
}

export async function updateMedication(
  updatedMedication: Medication
): Promise<void> {
  try {
    const medications = await getMedications();
    const index = medications.findIndex(
      (med) => med.id === updatedMedication.id
    );
    if (index !== -1) {
      medications[index] = updatedMedication;
      await AsyncStorage.setItem(MEDICATIONS_KEY, JSON.stringify(medications));
    }
  } catch (error) {
    console.error("Error updating medication:", error);
    throw error;
  }
}

export async function deleteMedication(id: string): Promise<void> {
  try {
    // Delete from local storage
    const medications = await getMedications();
    const updatedMedications = medications.filter((med) => med.id !== id);
    await AsyncStorage.setItem(
      MEDICATIONS_KEY,
      JSON.stringify(updatedMedications)
    );

    // Delete from Firebase
    const user = getCurrentUser();
    if (user) {
      try {
        await deletePatientMedication(id);
        console.log("Medication deleted from Firebase");
      } catch (firebaseError) {
        console.error("Error deleting from Firebase:", firebaseError);
        // Don't throw - local delete succeeded
      }
    }
  } catch (error) {
    console.error("Error deleting medication:", error);
    throw error;
  }
}

export async function getDoseHistory(): Promise<LocalDoseHistory[]> {
  try {
    // First, get from local storage
    const data = await AsyncStorage.getItem(DOSE_HISTORY_KEY);
    let localHistory: LocalDoseHistory[] = data ? JSON.parse(data) : [];

    // Always sync from Firebase to keep data up-to-date
    const user = getCurrentUser();
    if (user) {
      try {
        const firebaseHistory = await getPatientDoseHistory(user.uid);

        // Convert Firebase dose history to local format
        const syncedHistory: LocalDoseHistory[] = firebaseHistory.map((dose) => ({
          id: dose.id,
          medicationId: dose.medicationId,
          timestamp: dose.timestamp,
          taken: dose.taken,
          scheduledTime: dose.scheduledTime,
        }));

        // Always update local storage with Firebase data (Firebase is source of truth)
        await AsyncStorage.setItem(DOSE_HISTORY_KEY, JSON.stringify(syncedHistory));
        console.log(`✅ Synced ${syncedHistory.length} dose history records from Firebase to Local Storage`);
        return syncedHistory;
      } catch (firebaseError) {
        console.error("❌ Error syncing dose history from Firebase:", firebaseError);
        // Fall back to local data if Firebase sync fails
        console.log(`📱 Using ${localHistory.length} dose history records from Local Storage (offline mode)`);
      }
    }

    return localHistory;
  } catch (error) {
    console.error("Error getting dose history:", error);
    return [];
  }
}

export async function getTodaysDoses(): Promise<LocalDoseHistory[]> {
  try {
    const history = await getDoseHistory();
    const today = new Date().toDateString();
    return history.filter(
      (dose) => new Date(dose.timestamp).toDateString() === today
    );
  } catch (error) {
    console.error("Error getting today's doses:", error);
    return [];
  }
}

export async function recordDose(
  medicationId: string,
  taken: boolean,
  timestamp: string,
  scheduledTime?: string
): Promise<void> {
  try {
    const history = await getDoseHistory();
    const today = new Date().toDateString();

    // Check if this specific dose (medication + time) was already taken today
    const alreadyTaken = history.some((dose) => {
      const doseDate = new Date(dose.timestamp).toDateString();
      return (
        dose.medicationId === medicationId &&
        dose.taken &&
        doseDate === today &&
        (!scheduledTime || dose.scheduledTime === scheduledTime)
      );
    });

    if (alreadyTaken) {
      console.log("Dose already recorded for this time today");
      return;
    }

    const newDose: LocalDoseHistory = {
      id: Math.random().toString(36).substr(2, 9),
      medicationId,
      timestamp,
      taken,
      scheduledTime,
    };

    history.push(newDose);
    await AsyncStorage.setItem(DOSE_HISTORY_KEY, JSON.stringify(history));

    // Save to Firebase
    const user = getCurrentUser();
    if (user) {
      try {
        const medications = await getMedications();
        const medication = medications.find((med) => med.id === medicationId);

        await recordDoseHistory({
          userId: user.uid,
          medicationId,
          medicationName: medication?.name || "Unknown",
          timestamp,
          taken,
        });
        console.log("Dose history saved to Firebase");
      } catch (firebaseError) {
        console.error("Error saving dose to Firebase:", firebaseError);
        // Don't throw - local save succeeded
      }
    }

    // Update medication supply if taken
    if (taken) {
      const medications = await getMedications();
      const medication = medications.find((med) => med.id === medicationId);
      if (medication && medication.currentSupply > 0) {
        medication.currentSupply -= 1;
        await updateMedication(medication);

        // Check if refill notification should be triggered
        if (medication.refillReminder && medication.currentSupply <= medication.refillAt) {
          await scheduleRefillReminder(medication);
        }
      }
    }
  } catch (error) {
    console.error("Error recording dose:", error);
    throw error;
  }
}

export async function clearAllData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([MEDICATIONS_KEY, DOSE_HISTORY_KEY]);
  } catch (error) {
    console.error("Error clearing data:", error);
    throw error;
  }
}

// Re-export Firebase functions for convenience
export {
  getPatientMedications,
  getPatientDoseHistory,
  getMedicationDoseHistory,
} from "./firebaseService";
