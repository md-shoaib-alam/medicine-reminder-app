import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Linking,
  SafeAreaView,
  Keyboard,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import {
  findNearbyMedicine,
  searchMedicineInClinics,
  MedicineLocation,
  getUserProfile,
} from "../../utils/firebaseService";
import { getCurrentUser } from "../../utils/authService";
import { getMedications } from "../../utils/storage";

const MEDICINE_CATEGORIES = [
  { id: "All", label: "All", icon: "grid-outline" as const },
  { id: "Medicine", label: "Medicine", icon: "medical-outline" as const },
  { id: "Syrup", label: "Syrup", icon: "water-outline" as const },
  { id: "Injection", label: "Injection", icon: "fitness-outline" as const },
  { id: "Other", label: "Other", icon: "ellipsis-horizontal-outline" as const },
];

export default function MedicineFinderScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [results, setResults] = useState<MedicineLocation[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationPermission, setLocationPermission] = useState(false);
  const [patientMedications, setPatientMedications] = useState<string[]>([]);

  useEffect(() => {
    requestLocationPermission();
    loadPatientMedications();
  }, []);

  // Load patient's medications to show as default suggestions
  const loadPatientMedications = async () => {
    try {
      const meds = await getMedications();

      // Prioritize medicines that need refill
      const refillNeeded = meds.filter(
        (med) => med.refillReminder && med.currentSupply <= med.refillAt
      );
      const otherMeds = meds.filter(
        (med) => !med.refillReminder || med.currentSupply > med.refillAt
      );

      // Combine: refill needed first, then others
      const sortedMeds = [...refillNeeded, ...otherMeds];
      const medNames = sortedMeds.map((med) => med.name);
      setPatientMedications(medNames);

      // Auto-show patient medications as suggestions only if search is empty
      if (medNames.length > 0 && !searchQuery) {
        setSuggestions(medNames.slice(0, 5));
        setShowSuggestions(true);
      }
    } catch (error) {
      console.error("Error loading patient medications:", error);
    }
  };

  // Hide suggestions when user starts typing
  useEffect(() => {
    if (searchQuery.length > 0) {
      setShowSuggestions(false);
    } else {
      // Show patient medications when search is empty
      if (patientMedications.length > 0) {
        setSuggestions(patientMedications.slice(0, 5));
        setShowSuggestions(true);
      }
    }
  }, [searchQuery, patientMedications]);

  const requestLocationPermission = async () => {
    try {
      // First, try to get location from user profile (saved in background)
      const user = getCurrentUser();
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile && profile.latitude && profile.longitude) {
          setUserLocation({
            latitude: profile.latitude,
            longitude: profile.longitude,
          });
          setLocationPermission(true);
          console.log("Using saved user location from profile");
          return;
        }
      }

      // If no saved location, request fresh location
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        setLocationPermission(true);
        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
        console.log("Using fresh GPS location");
      } else {
        Alert.alert(
          "Location Permission",
          "Please enable location permission to find nearby clinics"
        );
      }
    } catch (error) {
      console.error("Error requesting location permission:", error);
    }
  };

  const handleSearch = async () => {
    // Dismiss keyboard
    Keyboard.dismiss();

    if (!searchQuery.trim()) {
      Alert.alert("Error", "Please enter a medicine name to search");
      return;
    }

    if (!userLocation) {
      Alert.alert(
        "Location Required",
        "Please enable location permission to find nearby clinics"
      );
      return;
    }

    setLoading(true);
    setShowSuggestions(false);
    try {
      console.log(`Searching for medicine: "${searchQuery}"`);
      const locations = await findNearbyMedicine(
        searchQuery,
        userLocation.latitude,
        userLocation.longitude
      );
      console.log(`Found ${locations.length} locations with medicine`);

      // Filter by category if selected
      let filtered = locations;
      if (selectedCategory !== "All") {
        filtered = locations.filter(
          (loc) => loc.inventory.category === selectedCategory
        );
        console.log(`After category filter (${selectedCategory}): ${filtered.length} locations`);
      }

      setResults(filtered);

      if (filtered.length === 0) {
        Alert.alert(
          "Medicine Not Found",
          `"${searchQuery}" is not available at any nearby clinics${
            selectedCategory !== "All" ? ` in the ${selectedCategory} category` : ""
          }.\n\nPlease check:\n• Medicine name spelling\n• Try searching without category filter\n• Contact clinics directly`,
          [{ text: "OK" }]
        );
      }
    } catch (error) {
      console.error("Search error:", error);
      Alert.alert("Error", "Failed to search for medicine. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const openMaps = (latitude: number, longitude: number, name: string) => {
    const scheme = Platform.select({
      ios: "maps:0,0?q=",
      android: "geo:0,0?q=",
    });
    const latLng = `${latitude},${longitude}`;
    const label = name;
    const url = Platform.select({
      ios: `${scheme}${label}@${latLng}`,
      android: `${scheme}${latLng}(${label})`,
    });

    if (url) {
      Linking.openURL(url);
    }
  };

  const callClinic = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={["#1a8e2d", "#146922"]}
        style={styles.headerGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      />

      <View style={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="chevron-back" size={28} color="#1a8e2d" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Find Medicine</Text>
        </View>

        <View style={styles.searchContainer}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color="#666" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search for medicine..."
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
            />
          </View>
          <TouchableOpacity
            style={styles.searchButton}
            onPress={handleSearch}
            disabled={loading}
          >
            <LinearGradient
              colors={["#1a8e2d", "#146922"]}
              style={styles.searchButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.searchButtonText}>
                {loading ? "Searching..." : "Search"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Medicine Suggestions */}
        {showSuggestions && suggestions.length > 0 && (
          <View style={styles.suggestionsContainer}>
            {suggestions.map((suggestion, index) => (
              <TouchableOpacity
                key={index}
                style={styles.suggestionItem}
                onPress={() => {
                  setSearchQuery(suggestion);
                  setShowSuggestions(false);
                  handleSearch();
                }}
              >
                <Ionicons name="medical-outline" size={16} color="#666" />
                <Text style={styles.suggestionText}>{suggestion}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Category Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryFilterContainer}
          contentContainerStyle={styles.categoryFilterContent}
        >
          {MEDICINE_CATEGORIES.map((category) => (
            <TouchableOpacity
              key={category.id}
              style={[
                styles.categoryFilterButton,
                selectedCategory === category.id && styles.categoryFilterButtonActive,
              ]}
              onPress={() => setSelectedCategory(category.id)}
            >
              <Ionicons
                name={category.icon}
                size={16}
                color={selectedCategory === category.id ? "white" : "#666"}
              />
              <Text
                style={[
                  styles.categoryFilterText,
                  selectedCategory === category.id && styles.categoryFilterTextActive,
                ]}
              >
                {category.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {!locationPermission && (
          <View style={styles.warningContainer}>
            <Ionicons name="warning" size={20} color="#FF9800" />
            <Text style={styles.warningText}>
              Location permission required to find nearby clinics
            </Text>
            <TouchableOpacity
              style={styles.enableButton}
              onPress={requestLocationPermission}
            >
              <Text style={styles.enableButtonText}>Enable</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView
          style={styles.resultsContainer}
          showsVerticalScrollIndicator={false}
        >
          {results.length > 0 && (
            <Text style={styles.resultsCount}>
              Found {results.length} clinic{results.length !== 1 ? "s" : ""}
            </Text>
          )}

          {results.map((location, index) => (
            <View key={`${location.clinic.id}-${index}`} style={styles.resultCard}>
              <View style={styles.clinicHeader}>
                <View style={styles.clinicIconContainer}>
                  <Ionicons name="medical" size={24} color="#1a8e2d" />
                </View>
                <View style={styles.clinicInfo}>
                  <Text style={styles.clinicName}>{location.clinic.name}</Text>
                  {location.distance !== undefined && (
                    <Text style={styles.distance}>
                      {location.distance.toFixed(1)} km away
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.medicineInfo}>
                <Text style={styles.medicineLabel}>Available Medicine:</Text>
                <Text style={styles.medicineName}>
                  {location.inventory.medicineName} - {location.inventory.dosage}
                </Text>
                <Text style={styles.quantity}>
                  Quantity: {location.inventory.quantity} units
                </Text>
                {location.inventory.price && (
                  <Text style={styles.price}>
                    Price: ₹{location.inventory.price}
                  </Text>
                )}
              </View>

              <View style={styles.contactInfo}>
                <Text style={styles.address}>{location.clinic.address}</Text>
                <Text style={styles.phone}>{location.clinic.phone}</Text>
                {location.clinic.operatingHours && (
                  <Text style={styles.hours}>
                    Hours: {location.clinic.operatingHours}
                  </Text>
                )}
              </View>

              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => callClinic(location.clinic.phone)}
                >
                  <Ionicons name="call" size={20} color="white" />
                  <Text style={styles.actionButtonText}>Call</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, styles.directionsButton]}
                  onPress={() =>
                    openMaps(
                      location.clinic.latitude,
                      location.clinic.longitude,
                      location.clinic.name
                    )
                  }
                >
                  <Ionicons name="navigate" size={20} color="white" />
                  <Text style={styles.actionButtonText}>Directions</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  headerGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: Platform.OS === "ios" ? 140 : 120,
  },
  content: {
    flex: 1,
    paddingTop: Platform.OS === "ios" ? 50 : 30,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 20 : 10,
    paddingBottom: 20,
    zIndex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "white",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "white",
    marginLeft: 15,
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#333",
  },
  searchButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  searchButtonGradient: {
    paddingVertical: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  searchButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  warningContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF3E0",
    padding: 15,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
  },
  warningText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: "#666",
  },
  enableButton: {
    backgroundColor: "#FF9800",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  enableButtonText: {
    color: "white",
    fontWeight: "600",
  },
  resultsContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  resultsCount: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 15,
  },
  resultCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  clinicHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  clinicIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  clinicInfo: {
    flex: 1,
  },
  clinicName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  distance: {
    fontSize: 14,
    color: "#1a8e2d",
    fontWeight: "600",
  },
  medicineInfo: {
    backgroundColor: "#f8f9fa",
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  medicineLabel: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
  },
  medicineName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 4,
  },
  quantity: {
    fontSize: 14,
    color: "#666",
    marginBottom: 2,
  },
  price: {
    fontSize: 14,
    color: "#1a8e2d",
    fontWeight: "600",
  },
  contactInfo: {
    marginBottom: 16,
  },
  address: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  phone: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  hours: {
    fontSize: 14,
    color: "#666",
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1a8e2d",
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  directionsButton: {
    backgroundColor: "#2196F3",
  },
  actionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  categoryFilterContainer: {
    paddingVertical: 12,
    backgroundColor: "#f5f5f5",
    marginTop: 0,
  },
  categoryFilterContent: {
    gap: 8,
    paddingHorizontal: 16,
  },
  categoryFilterButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    gap: 6,
    height: 36,
  },
  categoryFilterButtonActive: {
    backgroundColor: "#1a8e2d",
    borderColor: "#1a8e2d",
  },
  categoryFilterText: {
    fontSize: 12,
    color: "#666",
    fontWeight: "500",
  },
  categoryFilterTextActive: {
    color: "white",
    fontWeight: "600",
  },
  suggestionsContainer: {
    backgroundColor: "white",
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 12,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    maxHeight: 200,
  },
  suggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    gap: 10,
  },
  suggestionText: {
    fontSize: 14,
    color: "#333",
  },
});
