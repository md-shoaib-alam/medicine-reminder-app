import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Modal,
  FlatList,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
// import { BarCodeScanner } from "expo-barcode-scanner";
// import * as Permissions from "expo-permissions";
import { addInventoryItem, getUserProfile } from "../../utils/firebaseService";
import { getCurrentUser } from "../../utils/authService";

const MEDICINE_CATEGORIES = [
  { id: "Medicine", label: "Medicine", icon: "medical-outline" as const },
  { id: "Syrup", label: "Syrup", icon: "water-outline" as const },
  { id: "Injection", label: "Injection", icon: "fitness-outline" as const },
  { id: "Other", label: "Other", icon: "ellipsis-horizontal-outline" as const },
];
const STOCK_STATUS = {
  IN_STOCK: "in_stock",
  LOW_STOCK: "low_stock",
  OUT_OF_STOCK: "out_of_stock",
};

export default function AddInventoryScreen() {
  const router = useRouter();
  const [form, setForm] = useState({
    medicineName: "",
    dosage: "",
    quantity: "",
    price: "",
    category: "Medicine",
  });
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const barcodeScanned = useRef(false);

  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const user = getCurrentUser();
        if (!user) {
          Alert.alert("Error", "You must be logged in");
          router.replace("/auth");
          return;
        }

        const profile = await getUserProfile(user.uid);
        if (!profile || profile.role !== "clinic" || !profile.clinicId) {
          Alert.alert("Error", "Invalid clinic account");
          router.back();
          return;
        }

        setClinicId(profile.clinicId);
      } catch (error) {
        console.error("Error loading user profile:", error);
        Alert.alert("Error", "Failed to load user profile");
        router.back();
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, []);

  // Request camera permission for barcode scanner - commented out for now
  // useEffect(() => {
  //   const requestCameraPermission = async () => {
  //     try {
  //       const { status } = await BarCodeScanner.requestPermissionsAsync();
  //       setHasPermission(status === "granted");
  //     } catch (error) {
  //       console.error("Error requesting camera permission:", error);
  //       setHasPermission(false);
  //     }
  //   };

  //   requestCameraPermission();
  // }, []);

  // const handleBarcodeScanned = ({ data }: { data: string }) => {
  //   if (barcodeScanned.current) return;
  //   barcodeScanned.current = true;

  //   // Use barcode data as medicine name (or you can parse it differently)
  //   setForm({ ...form, medicineName: data });
  //   setShowBarcodeScanner(false);
  //   barcodeScanned.current = false;

  //   Alert.alert("Success", `Barcode scanned: ${data}`);
  // };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!form.medicineName.trim()) {
      newErrors.medicineName = "Medicine name is required";
    }

    if (!form.dosage.trim()) {
      newErrors.dosage = "Dosage is required";
    }

    if (!form.quantity.trim()) {
      newErrors.quantity = "Quantity is required";
    } else if (isNaN(Number(form.quantity)) || Number(form.quantity) < 0) {
      newErrors.quantity = "Quantity must be a valid number";
    }

    if (form.price && (isNaN(Number(form.price)) || Number(form.price) < 0)) {
      newErrors.price = "Price must be a valid number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    try {
      if (!clinicId) {
        Alert.alert("Error", "Clinic ID not found");
        return;
      }

      if (!validateForm()) {
        Alert.alert("Error", "Please fill in all required fields correctly");
        return;
      }

      if (isSubmitting) return;
      setIsSubmitting(true);

      const quantity = Number(form.quantity);
      let stockStatus = STOCK_STATUS.IN_STOCK;
      if (quantity === 0) {
        stockStatus = STOCK_STATUS.OUT_OF_STOCK;
      } else if (quantity < 10) {
        stockStatus = STOCK_STATUS.LOW_STOCK;
      }

      await addInventoryItem({
        clinicId,
        medicineName: form.medicineName,
        dosage: form.dosage,
        quantity,
        price: form.price ? Number(form.price) : 0,
        category: form.category,
        stockStatus,
      });

      Alert.alert(
        "Success",
        "Medicine added to inventory successfully",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ],
        { cancelable: false }
      );
    } catch (error) {
      console.error("Save error:", error);
      Alert.alert(
        "Error",
        "Failed to add medicine to inventory. Please try again.",
        [{ text: "OK" }],
        { cancelable: false }
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loadingText}>Loading...</Text>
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
          <Text style={styles.headerTitle}>Add Medicine</Text>
        </View>

        <ScrollView
          style={styles.formContainer}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.formContentContainer}
        >
          <View style={styles.section}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Medicine Name *</Text>
              {/* Barcode scanner button - commented out for now */}
              {/* <TouchableOpacity
                  style={styles.barcodeButton}
                  onPress={() => setShowBarcodeScanner(true)}
                >
                  <Ionicons name="barcode-outline" size={20} color="#1a8e2d" />
                  <Text style={styles.barcodeButtonText}>Scan</Text>
                </TouchableOpacity> */}
              <TextInput
                style={[styles.input, errors.medicineName && styles.inputError]}
                placeholder="e.g., Aspirin"
                placeholderTextColor="#999"
                value={form.medicineName}
                onChangeText={(text) => {
                  setForm({ ...form, medicineName: text });
                  if (errors.medicineName) {
                    setErrors({ ...errors, medicineName: "" });
                  }
                }}
              />
              {errors.medicineName && (
                <Text style={styles.errorText}>{errors.medicineName}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Dosage *</Text>
              <TextInput
                style={[styles.input, errors.dosage && styles.inputError]}
                placeholder="e.g., 500mg"
                placeholderTextColor="#999"
                value={form.dosage}
                onChangeText={(text) => {
                  setForm({ ...form, dosage: text });
                  if (errors.dosage) {
                    setErrors({ ...errors, dosage: "" });
                  }
                }}
              />
              {errors.dosage && (
                <Text style={styles.errorText}>{errors.dosage}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Quantity *</Text>
              <TextInput
                style={[styles.input, errors.quantity && styles.inputError]}
                placeholder="e.g., 100"
                placeholderTextColor="#999"
                value={form.quantity}
                onChangeText={(text) => {
                  setForm({ ...form, quantity: text });
                  if (errors.quantity) {
                    setErrors({ ...errors, quantity: "" });
                  }
                }}
                keyboardType="numeric"
              />
              {errors.quantity && (
                <Text style={styles.errorText}>{errors.quantity}</Text>
              )}
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Category *</Text>
              <TouchableOpacity
                style={styles.categoryButton}
                onPress={() => setShowCategoryModal(true)}
              >
                {MEDICINE_CATEGORIES.find((cat) => cat.id === form.category) && (
                  <Ionicons
                    name={MEDICINE_CATEGORIES.find((cat) => cat.id === form.category)!.icon}
                    size={20}
                    color="#666"
                  />
                )}
                <Text style={styles.categoryButtonText}>{form.category}</Text>
                <Ionicons name="chevron-down" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {/* Price field */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Price in ₹ (Optional)</Text>
              <TextInput
                style={[styles.input, errors.price && styles.inputError]}
                placeholder="e.g., 99.99"
                placeholderTextColor="#999"
                value={form.price}
                onChangeText={(text) => {
                  setForm({ ...form, price: text });
                  if (errors.price) {
                    setErrors({ ...errors, price: "" });
                  }
                }}
                keyboardType="decimal-pad"
              />
              {errors.price && (
                <Text style={styles.errorText}>{errors.price}</Text>
              )}
            </View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              isSubmitting && styles.saveButtonDisabled,
            ]}
            onPress={handleSave}
            disabled={isSubmitting}
          >
            <LinearGradient
              colors={["#1a8e2d", "#146922"]}
              style={styles.saveButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.saveButtonText}>
                {isSubmitting ? "Adding..." : "Add to Inventory"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.back()}
            disabled={isSubmitting}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Category Modal */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <Ionicons name="close" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={MEDICINE_CATEGORIES}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.categoryOption,
                    form.category === item.id && styles.categoryOptionSelected,
                  ]}
                  onPress={() => {
                    setForm({ ...form, category: item.id });
                    setShowCategoryModal(false);
                  }}
                >
                  <View style={styles.categoryOptionLeft}>
                    <Ionicons
                      name={item.icon}
                      size={24}
                      color={form.category === item.id ? "#4CAF50" : "#666"}
                    />
                    <Text
                      style={[
                        styles.categoryOptionText,
                        form.category === item.id && styles.categoryOptionTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                  {form.category === item.id && (
                    <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Barcode Scanner Modal - commented out for now */}
      {/* <Modal
        visible={showBarcodeScanner}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBarcodeScanner(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.barcodeScannerContainer}>
            {hasPermission ? (
              <>
                <BarCodeScanner
                  onBarCodeScanned={handleBarcodeScanned}
                  style={styles.barcodeScanner}
                />
                <View style={styles.barcodeScannerOverlay}>
                  <Text style={styles.barcodeScannerText}>
                    Point camera at barcode
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.noCameraPermission}>
                <Ionicons name="camera-off" size={48} color="#999" />
                <Text style={styles.noCameraPermissionText}>
                  Camera permission denied
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.closeScannerButton}
              onPress={() => setShowBarcodeScanner(false)}
            >
              <Text style={styles.closeScannerButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal> */}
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
  formContainer: {
    flex: 1,
  },
  formContentContainer: {
    padding: 20,
  },
  section: {
    marginBottom: 25,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    color: "#333",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  inputError: {
    borderColor: "#FF5252",
  },
  errorText: {
    color: "#FF5252",
    fontSize: 12,
    marginTop: 4,
  },
  footer: {
    padding: 20,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  saveButton: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 12,
  },
  saveButtonGradient: {
    paddingVertical: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  saveButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  cancelButton: {
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  cancelButtonText: {
    color: "#666",
    fontSize: 16,
    fontWeight: "600",
  },
  saveButtonDisabled: {
    opacity: 0.7,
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
  categoryButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    gap: 10,
  },
  categoryButtonText: {
    flex: 1,
    fontSize: 16,
    color: "#333",
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#333",
  },
  categoryOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  categoryOptionSelected: {
    backgroundColor: "#E8F5E9",
  },
  categoryOptionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  categoryOptionText: {
    fontSize: 16,
    color: "#333",
  },
  categoryOptionTextSelected: {
    color: "#4CAF50",
    fontWeight: "600",
  },
  labelWithButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  barcodeButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  barcodeButtonText: {
    fontSize: 12,
    color: "#1a8e2d",
    fontWeight: "600",
  },
  barcodeScannerContainer: {
    flex: 1,
    backgroundColor: "black",
    justifyContent: "center",
    alignItems: "center",
  },
  barcodeScanner: {
    ...StyleSheet.absoluteFillObject,
  },
  barcodeScannerOverlay: {
    position: "absolute",
    bottom: 100,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  barcodeScannerText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  noCameraPermission: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  noCameraPermissionText: {
    marginTop: 12,
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
  closeScannerButton: {
    position: "absolute",
    bottom: 30,
    backgroundColor: "#1a8e2d",
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 8,
  },
  closeScannerButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
});
