import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { getCurrentUser, signOutUser } from "../../utils/authService";
import { getUserProfile, getClinicById, updateClinic, updateUserProfile } from "../../utils/firebaseService";

export default function ClinicSettingsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    address: "",
    phone: "",
    email: "",
    latitude: "",
    longitude: "",
    operatingHours: "",
  });
  const [userForm, setUserForm] = useState({
    displayName: "",
    userEmail: "",
  });
  const [activeTab, setActiveTab] = useState<"clinic" | "profile">("clinic");

  useEffect(() => {
    loadClinicData();
  }, []);

  const loadClinicData = async () => {
    try {
      setLoading(true);
      const user = getCurrentUser();
      if (!user) {
        Alert.alert("Error", "Please login first");
        router.replace("/auth");
        return;
      }

      const profile = await getUserProfile(user.uid);
      if (!profile || profile.role !== "clinic") {
        Alert.alert("Access Denied", "This page is only for clinic users");
        router.replace("/home");
        return;
      }

      if (!profile.clinicId) {
        Alert.alert("Error", "No clinic associated with this account");
        router.replace("/clinic-setup");
        return;
      }

      setClinicId(profile.clinicId);

      // Load user profile info
      setUserForm({
        displayName: profile.displayName || "",
        userEmail: profile.email || "",
      });

      const clinic = await getClinicById(profile.clinicId);
      if (clinic) {
        setForm({
          name: clinic.name,
          address: clinic.address,
          phone: clinic.phone,
          email: clinic.email,
          latitude: clinic.latitude.toString(),
          longitude: clinic.longitude.toString(),
          operatingHours: clinic.operatingHours,
        });
      }
    } catch (error) {
      console.error("Error loading clinic data:", error);
      Alert.alert("Error", "Failed to load clinic data");
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentLocation = async () => {
    try {
      setIsFetchingLocation(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Please enable location permissions");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setForm({
        ...form,
        latitude: location.coords.latitude.toFixed(6),
        longitude: location.coords.longitude.toFixed(6),
      });

      Alert.alert("Success", "Location updated successfully!");
    } catch (error) {
      console.error("Error fetching location:", error);
      Alert.alert("Error", "Failed to fetch location");
    } finally {
      setIsFetchingLocation(false);
    }
  };

  const handleSaveClinic = async () => {
    try {
      setSaving(true);

      if (!clinicId) {
        Alert.alert("Error", "Clinic ID not found");
        return;
      }

      if (!form.name || !form.address || !form.phone || !form.email || !form.latitude || !form.longitude || !form.operatingHours) {
        Alert.alert("Error", "Please fill in all fields");
        return;
      }

      await updateClinic(clinicId, {
        name: form.name,
        address: form.address,
        phone: form.phone,
        email: form.email,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        operatingHours: form.operatingHours,
      });

      Alert.alert("Success", "Clinic settings updated successfully!");
    } catch (error) {
      console.error("Error saving clinic settings:", error);
      Alert.alert("Error", "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSaving(true);

      const user = getCurrentUser();
      if (!user) {
        Alert.alert("Error", "User not found");
        return;
      }

      if (!userForm.displayName) {
        Alert.alert("Error", "Please enter your name");
        return;
      }

      await updateUserProfile(user.uid, {
        displayName: userForm.displayName,
      });

      Alert.alert("Success", "Profile updated successfully!");
    } catch (error) {
      console.error("Error saving profile:", error);
      Alert.alert("Error", "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", onPress: () => {} },
      {
        text: "Logout",
        onPress: async () => {
          try {
            await signOutUser();
            router.replace("/auth");
          } catch (error) {
            Alert.alert("Error", "Failed to logout");
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading clinic data...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={["#4CAF50", "#2E7D32"]} style={styles.gradientHeader}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={28} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === "clinic" && styles.activeTab]}
            onPress={() => setActiveTab("clinic")}
          >
            <Ionicons name="medical" size={20} color={activeTab === "clinic" ? "white" : "#ccc"} />
            <Text style={[styles.tabText, activeTab === "clinic" && styles.activeTabText]}>
              Clinic
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === "profile" && styles.activeTab]}
            onPress={() => setActiveTab("profile")}
          >
            <Ionicons name="person" size={20} color={activeTab === "profile" ? "white" : "#ccc"} />
            <Text style={[styles.tabText, activeTab === "profile" && styles.activeTabText]}>
              Profile
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {activeTab === "clinic" ? (
            <>
              <Text style={styles.sectionTitle}>Clinic Information</Text>

          {/* Clinic Name */}
          <View style={styles.inputContainer}>
            <Ionicons name="medical-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Clinic Name"
              placeholderTextColor="#999"
              value={form.name}
              onChangeText={(text) => setForm({ ...form, name: text })}
            />
          </View>

          {/* Address */}
          <View style={styles.inputContainer}>
            <Ionicons name="location-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Address"
              placeholderTextColor="#999"
              value={form.address}
              onChangeText={(text) => setForm({ ...form, address: text })}
              multiline
            />
          </View>

          {/* Phone */}
          <View style={styles.inputContainer}>
            <Ionicons name="call-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Phone"
              placeholderTextColor="#999"
              value={form.phone}
              onChangeText={(text) => setForm({ ...form, phone: text })}
              keyboardType="phone-pad"
            />
          </View>

          {/* Email */}
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#999"
              value={form.email}
              onChangeText={(text) => setForm({ ...form, email: text })}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <Text style={styles.sectionTitle}>Location</Text>

          {/* Latitude */}
          <View style={styles.inputContainer}>
            <Ionicons name="navigate-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Latitude"
              placeholderTextColor="#999"
              value={form.latitude}
              onChangeText={(text) => setForm({ ...form, latitude: text })}
              keyboardType="decimal-pad"
            />
          </View>

          {/* Longitude */}
          <View style={styles.inputContainer}>
            <Ionicons name="navigate-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Longitude"
              placeholderTextColor="#999"
              value={form.longitude}
              onChangeText={(text) => setForm({ ...form, longitude: text })}
              keyboardType="decimal-pad"
            />
          </View>

          {/* Fetch Location Button */}
          <TouchableOpacity
            style={styles.locationButton}
            onPress={fetchCurrentLocation}
            disabled={isFetchingLocation}
          >
            {isFetchingLocation ? (
              <ActivityIndicator size="small" color="#4CAF50" />
            ) : (
              <Ionicons name="location" size={20} color="#4CAF50" />
            )}
            <Text style={styles.locationButtonText}>
              {isFetchingLocation ? "Fetching..." : "Update to Current Location"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Operating Hours</Text>

          {/* Operating Hours */}
          <View style={styles.inputContainer}>
            <Ionicons name="time-outline" size={20} color="#666" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="e.g., Mon-Fri 9AM-5PM, Sat 10AM-2PM"
              placeholderTextColor="#999"
              value={form.operatingHours}
              onChangeText={(text) => setForm({ ...form, operatingHours: text })}
              multiline
            />
          </View>

              {/* Save Button */}
              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSaveClinic}
                disabled={saving}
              >
                <Text style={styles.saveButtonText}>
                  {saving ? "Saving..." : "Save Clinic"}
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Profile Information</Text>

              {/* Display Name */}
              <View style={styles.inputContainer}>
                <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Your Name"
                  placeholderTextColor="#999"
                  value={userForm.displayName}
                  onChangeText={(text) => setUserForm({ ...userForm, displayName: text })}
                />
              </View>

              {/* Email (Read-only) */}
              <View style={styles.inputContainer}>
                <Ionicons name="mail-outline" size={20} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.readOnlyInput]}
                  placeholder="Email"
                  placeholderTextColor="#999"
                  value={userForm.userEmail}
                  editable={false}
                />
              </View>

              {/* Save Profile Button */}
              <TouchableOpacity
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSaveProfile}
                disabled={saving}
              >
                <Text style={styles.saveButtonText}>
                  {saving ? "Saving..." : "Save Profile"}
                </Text>
              </TouchableOpacity>

              {/* Logout Button */}
              <TouchableOpacity
                style={[styles.logoutButton]}
                onPress={handleLogout}
              >
                <Ionicons name="log-out-outline" size={20} color="white" />
                <Text style={styles.logoutButtonText}>Logout</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
  gradientHeader: {
    paddingBottom: 20,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 25 : 15,
    paddingBottom: 10,
  },
  backButton: {
    marginRight: 15,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "white",
  },
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    gap: 8,
  },
  activeTab: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  tabText: {
    color: "#ccc",
    fontSize: 14,
    fontWeight: "500",
  },
  activeTabText: {
    color: "white",
    fontWeight: "600",
  },
  card: {
    backgroundColor: "white",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
    minHeight: "100%",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginTop: 20,
    marginBottom: 15,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    paddingHorizontal: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 15,
    fontSize: 16,
    color: "#333",
  },
  locationButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8F5E9",
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#4CAF50",
  },
  locationButtonText: {
    color: "#4CAF50",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8,
  },
  saveButton: {
    backgroundColor: "#4CAF50",
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 30,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  readOnlyInput: {
    backgroundColor: "#f0f0f0",
    color: "#999",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E53935",
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 15,
    marginBottom: 30,
    gap: 8,
  },
  logoutButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});

