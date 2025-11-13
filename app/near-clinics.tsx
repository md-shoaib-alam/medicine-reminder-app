import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Linking,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import {
  getClinics,
  calculateDistance,
  Clinic,
} from "../utils/firebaseService";
import { getCurrentUser } from "../utils/authService";

export default function NearClinicsScreen() {
  const router = useRouter();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    loadNearbyClinics();
  }, []);

  const loadNearbyClinics = async () => {
    try {
      setLoading(true);

      // Get user's current location
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setUserLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      // Get all clinics directly
      const allClinics = await getClinics();

      // Calculate distances for each clinic
      const clinicsWithDistance = allClinics.map((clinic) => ({
        ...clinic,
        distance: calculateDistance(
          location.coords.latitude,
          location.coords.longitude,
          clinic.latitude,
          clinic.longitude
        ),
      }));

      // Sort by distance
      const sortedClinics = clinicsWithDistance.sort(
        (a, b) => a.distance - b.distance
      );

      setClinics(sortedClinics);
    } catch (error) {
      console.error("Error loading nearby clinics:", error);
      Alert.alert("Error", "Failed to load nearby clinics");
    } finally {
      setLoading(false);
    }
  };

  const openMaps = (clinic: Clinic) => {
    if (!userLocation) return;

    const url =
      Platform.OS === "ios"
        ? `maps://maps.apple.com/?saddr=${userLocation.latitude},${userLocation.longitude}&daddr=${clinic.latitude},${clinic.longitude}&dirflg=d`
        : `https://www.google.com/maps/dir/?api=1&origin=${userLocation.latitude},${userLocation.longitude}&destination=${clinic.latitude},${clinic.longitude}`;

    Linking.openURL(url);
  };

  const callClinic = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading nearby clinics...</Text>
      </View>
    );
  }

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
          <Text style={styles.headerTitle}>Nearby Clinics</Text>
        </View>

        <ScrollView
          style={styles.clinicsContainer}
          showsVerticalScrollIndicator={false}
        >
          {clinics.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="location-outline" size={64} color="#ccc" />
              <Text style={styles.emptyStateText}>No clinics found nearby</Text>
              <Text style={styles.emptyStateSubtext}>
                Try adjusting your location or check back later
              </Text>
            </View>
          ) : (
            clinics.map((clinic, index) => (
              <View key={clinic.id} style={styles.clinicCard}>
                <View style={styles.clinicHeader}>
                  <View style={styles.clinicIconContainer}>
                    <Ionicons name="medical" size={24} color="#1a8e2d" />
                  </View>
                  <View style={styles.clinicInfo}>
                    <Text style={styles.clinicName}>{clinic.name}</Text>
                    <View style={styles.distanceContainer}>
                      <Ionicons name="location" size={14} color="#666" />
                      <Text style={styles.clinicDistance}>
                        {clinic.distance?.toFixed(1)} km away
                      </Text>
                    </View>
                  </View>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>#{index + 1}</Text>
                  </View>
                </View>

                <View style={styles.clinicDetails}>
                  <View style={styles.detailRow}>
                    <Ionicons name="location-outline" size={16} color="#666" />
                    <Text style={styles.clinicAddress}>{clinic.address}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Ionicons name="time-outline" size={16} color="#666" />
                    <Text style={styles.clinicHours}>
                      {clinic.operatingHours || "Not specified"}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => openMaps(clinic)}
                  >
                    <LinearGradient
                      colors={["#1a8e2d", "#146922"]}
                      style={styles.actionButtonGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      <Ionicons name="navigate" size={18} color="white" />
                      <Text style={styles.actionButtonText}>Directions</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButtonOutline}
                    onPress={() => callClinic(clinic.phone)}
                  >
                    <Ionicons name="call" size={18} color="#1a8e2d" />
                    <Text style={styles.actionButtonOutlineText}>Call</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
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
  centerContent: {
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  headerGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  content: {
    flex: 1,
    paddingTop: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 20 : 10,
    paddingBottom: 15,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1a8e2d",
    marginLeft: 12,
  },
  clinicsContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#666",
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: "#999",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  clinicCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: "#f0f0f0",
  },
  clinicHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  clinicIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#e8f5e9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  clinicInfo: {
    flex: 1,
  },
  clinicName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  distanceContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  clinicDistance: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
  },
  rankBadge: {
    backgroundColor: "#1a8e2d",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  rankText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
  },
  clinicDetails: {
    marginBottom: 14,
    gap: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  clinicAddress: {
    fontSize: 13,
    color: "#666",
    flex: 1,
    lineHeight: 18,
  },
  clinicHours: {
    fontSize: 13,
    color: "#666",
    flex: 1,
    lineHeight: 18,
  },
  actionButtons: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    flex: 1,
    borderRadius: 10,
    overflow: "hidden",
  },
  actionButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 6,
  },
  actionButtonOutline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#1a8e2d",
    backgroundColor: "white",
    gap: 6,
  },
  actionButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  actionButtonOutlineText: {
    color: "#1a8e2d",
    fontSize: 14,
    fontWeight: "600",
  },
});

