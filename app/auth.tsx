import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  signUpWithEmail,
  signInWithEmail,
  signUpWithPhone,
  signInWithPhone,
  verifyPhoneOTP,
  verifyPhoneOTPLogin,
  signInWithGoogle,
  onAuthChange,
  getUserProfile,
  useGoogleAuth,
} from "../utils/authService";
import { UserRole, UserProfile } from "../utils/firebaseService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";

const { width } = Dimensions.get("window");

export default function AuthScreen() {
  const router = useRouter();
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSignUp, setIsSignUp] = useState(false);
  const [emailOrPhone, setEmailOrPhone] = useState(""); // Single input for email or phone
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [hasClinicLicense, setHasClinicLicense] = useState(false);
  const [showGoogleRoleSelection, setShowGoogleRoleSelection] = useState(false);
  const [googleRoleSelected, setGoogleRoleSelected] = useState<"clinic" | "patient" | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Google Auth Hook
  const { request, promptAsync } = useGoogleAuth();

  // Auto-detect if input is email or phone
  const isPhoneNumber = (input: string): boolean => {
    // Check if input starts with + or contains only digits
    const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
    return phoneRegex.test(input.replace(/\s/g, ''));
  };

  const isEmail = (input: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(input);
  };

  useEffect(() => {
    // Check if user is already authenticated
    const unsubscribe = onAuthChange(async (user) => {
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile) {
          // Store role in AsyncStorage for quick access
          await AsyncStorage.setItem("userRole", profile.role);

          // Navigate based on role
          if (profile.role === "clinic") {
            // Check if clinic setup is complete
            if (!profile.clinicId) {
              router.replace("/clinic-setup");
            } else {
              router.replace("/clinic");
            }
          } else {
            router.replace("/home");
          }
        }
      }
    });
    return unsubscribe;
  }, []);

  const handleGoogleAuth = async () => {
    try {
      if (!request) {
        setError("Google Sign-In is not ready yet");
        return;
      }

      // Show role selection modal for Google login
      setShowGoogleRoleSelection(true);
    } catch (err: any) {
      setError(err.message || "Google sign-in failed");
    }
  };

  const handleGoogleRoleSelected = async (role: "clinic" | "patient") => {
    try {
      setIsAuthenticating(true);
      setError(null);
      setGoogleRoleSelected(role);

      const { user, profile } = await signInWithGoogle(role, promptAsync);

      // Store role in AsyncStorage
      await AsyncStorage.setItem("userRole", profile.role);

      // Navigate based on role
      if (profile.role === "clinic") {
        // Check if clinic setup is complete
        if (!profile.clinicId) {
          router.replace("/clinic-setup");
        } else {
          router.replace("/clinic");
        }
      } else {
        router.replace("/home");
      }
    } catch (err: any) {
      setError(err.message || "Google sign-in failed");
      setShowGoogleRoleSelection(false);
      setGoogleRoleSelected(null);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleAuth = async () => {
    try {
      setIsAuthenticating(true);
      setError(null);

      if (!emailOrPhone) {
        setError("Please enter your email or phone number");
        return;
      }

      if (isSignUp && !displayName.trim()) {
        setError("Please enter your name");
        return;
      }

      // Determine role for signup
      let role: UserRole = "patient";
      if (isSignUp) {
        role = hasClinicLicense ? "clinic" : "patient";
      }

      // Auto-detect if input is phone or email
      const isPhone = isPhoneNumber(emailOrPhone);
      const isEmailInput = isEmail(emailOrPhone);

      if (!isPhone && !isEmailInput) {
        setError("Please enter a valid email or phone number");
        return;
      }

      if (isPhone) {
        // Phone authentication flow
        if (verificationId && !otp) {
          setError("Please enter the OTP");
          return;
        }

        if (!verificationId) {
          // Step 1: Send OTP
          console.log("Sending OTP to phone:", emailOrPhone);

          const vid = isSignUp
            ? await signUpWithPhone(emailOrPhone, role, displayName)
            : await signInWithPhone(emailOrPhone);

          setVerificationId(vid);
          Alert.alert("OTP Sent", `A 6-digit verification code has been sent to ${emailOrPhone}. For demo, use any 6-digit code.`);
        } else {
          // Step 2: Verify OTP
          console.log("Verifying OTP...");

          const result = isSignUp
            ? await verifyPhoneOTP(verificationId, otp, role, displayName)
            : await verifyPhoneOTPLogin(verificationId, otp);

          const profile = result.profile;

          // Store role in AsyncStorage
          await AsyncStorage.setItem("userRole", profile.role);

          // Navigate based on role
          navigateBasedOnRole(profile);
        }
      } else {
        // Email authentication flow
        if (!password) {
          setError("Please enter your password");
          return;
        }

        if (isSignUp && password !== confirmPassword) {
          setError("Passwords do not match");
          return;
        }

        console.log("Starting email authentication...", { isSignUp, email: emailOrPhone, role });

        let profile;

        if (isSignUp) {
          console.log("Calling signUpWithEmail...");
          const result = await signUpWithEmail(emailOrPhone, password, role, displayName);
          console.log("Signup result:", result);
          profile = result.profile;
        } else {
          console.log("Calling signInWithEmail...");
          const result = await signInWithEmail(emailOrPhone, password);
          console.log("Signin result:", result);
          profile = result.profile;
        }

        console.log("Profile retrieved:", profile);

        // Store role in AsyncStorage
        await AsyncStorage.setItem("userRole", profile.role);
        console.log("Role stored in AsyncStorage:", profile.role);

        // Navigate based on role
        navigateBasedOnRole(profile);
      }
    } catch (err: any) {
      console.error("Authentication error:", err);
      setError(err.message || "Authentication failed");
    } finally {
      setIsAuthenticating(false);
    }
  };

  const navigateBasedOnRole = (profile: UserProfile) => {
    if (profile.role === "clinic") {
      // Check if clinic setup is complete
      if (!profile.clinicId) {
        console.log("Navigating to clinic-setup...");
        router.replace("/clinic-setup");
      } else {
        console.log("Navigating to clinic...");
        router.replace("/clinic");
      }
    } else {
      console.log("Navigating to home...");
      router.replace("/home");
    }
  };

  return (
    <LinearGradient colors={["#4CAF50", "#2E7D32"]} style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Ionicons name="medical" size={80} color="white" />
            </View>

            <Text style={styles.title}>MedRemind</Text>
            <Text style={styles.subtitle}>Your Personal Medication Assistant</Text>

            <View style={styles.card}>
              <Text style={styles.welcomeText}>
                {isSignUp ? "Create Account" : "Welcome Back!"}
              </Text>
              <Text style={styles.instructionText}>
                {isSignUp
                  ? "Sign up to get started"
                  : "Sign in to continue"}
              </Text>

              {/* Name Input (Sign Up Only) */}
              {isSignUp && (
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={20} color="#666" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={hasClinicLicense ? "Clinic Name" : "Your Name"}
                    placeholderTextColor="#999"
                    value={displayName}
                    onChangeText={setDisplayName}
                    autoCapitalize="words"
                  />
                </View>
              )}

              {/* Email or Phone Input */}
              <View style={styles.inputContainer}>
                <Ionicons
                  name={isPhoneNumber(emailOrPhone) ? "call-outline" : "mail-outline"}
                  size={20}
                  color="#666"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Email or Phone Number"
                  placeholderTextColor="#999"
                  value={emailOrPhone}
                  onChangeText={setEmailOrPhone}
                  keyboardType="default"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {/* Show OTP input if verification ID exists (phone auth) */}
              {verificationId && (
                <View style={styles.inputContainer}>
                  <Ionicons name="keypad-outline" size={20} color="#666" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor="#999"
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoCapitalize="none"
                  />
                </View>
              )}

              {/* Password Input (only for email auth and no OTP pending) */}
              {!verificationId && !isPhoneNumber(emailOrPhone) && (
                <>
                  <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="Password"
                      placeholderTextColor="#999"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeIcon}
                    >
                      <Ionicons
                        name={showPassword ? "eye-outline" : "eye-off-outline"}
                        size={20}
                        color="#666"
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Confirm Password (Sign Up Only) */}
                  {isSignUp && (
                    <View style={styles.inputContainer}>
                      <Ionicons name="lock-closed-outline" size={20} color="#666" style={styles.inputIcon} />
                      <TextInput
                        style={styles.input}
                        placeholder="Confirm Password"
                        placeholderTextColor="#999"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showConfirmPassword}
                        autoCapitalize="none"
                      />
                      <TouchableOpacity
                        onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                        style={styles.eyeIcon}
                      >
                        <Ionicons
                          name={showConfirmPassword ? "eye-outline" : "eye-off-outline"}
                          size={20}
                          color="#666"
                        />
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}

              {/* Account Type Selection (Sign Up Only) */}
              {isSignUp && (
                <View style={styles.accountTypeContainer}>
                  <Text style={styles.accountTypeLabel}>Account Type (Optional):</Text>

                  <TouchableOpacity
                    style={styles.checkboxContainer}
                    onPress={() => setHasClinicLicense(!hasClinicLicense)}
                  >
                    <Ionicons
                      name={hasClinicLicense ? "checkbox" : "square-outline"}
                      size={24}
                      color={hasClinicLicense ? "#4CAF50" : "#666"}
                    />
                    <Text style={styles.checkboxLabel}>
                      I have a clinic/pharmacy license
                    </Text>
                  </TouchableOpacity>

                  <Text style={styles.accountTypeHint}>
                    Leave unchecked if you're a patient or other user
                  </Text>
                </View>
              )}

              {/* Auth Button */}
              <TouchableOpacity
                style={[styles.button, isAuthenticating && styles.buttonDisabled]}
                onPress={handleAuth}
                disabled={isAuthenticating}
              >
                <Ionicons
                  name={verificationId ? "checkmark-circle-outline" : (isPhoneNumber(emailOrPhone) ? "call-outline" : "mail-outline")}
                  size={24}
                  color="white"
                  style={styles.buttonIcon}
                />
                <Text style={styles.buttonText}>
                  {isAuthenticating
                    ? "Processing..."
                    : verificationId
                    ? "Verify OTP"
                    : isSignUp
                    ? "Sign Up"
                    : "Sign In"}
                </Text>
              </TouchableOpacity>

              {/* Divider */}
              {/* <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View> */}

              {/* Google Sign-In Button - Commented out (not working in Expo Go) */}
              {/* <TouchableOpacity
                style={[styles.googleButton, isAuthenticating && styles.buttonDisabled]}
                onPress={handleGoogleAuth}
                disabled={isAuthenticating}
              >
                <Ionicons
                  name="logo-google"
                  size={24}
                  color="#DB4437"
                  style={styles.buttonIcon}
                />
                <Text style={styles.googleButtonText}>
                  {isSignUp ? "Sign up" : "Sign in"} with Google
                </Text>
              </TouchableOpacity> */}

              {/* Toggle Sign Up/Sign In */}
              <TouchableOpacity
                style={styles.toggleButton}
                onPress={() => {
                  setIsSignUp(!isSignUp);
                  setError(null);
                  setConfirmPassword("");
                }}
              >
                <Text style={styles.toggleButtonText}>
                  {isSignUp 
                    ? "Already have an account? Sign In" 
                    : "Don't have an account? Sign Up"}
                </Text>
              </TouchableOpacity>

              {error && (
                <View style={styles.errorContainer}>
                  <Ionicons name="alert-circle" size={20} color="#f44336" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Google Role Selection Modal */}
      <Modal
        visible={showGoogleRoleSelection}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGoogleRoleSelection(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.roleSelectionModal}>
            <Text style={styles.roleSelectionTitle}>Select Your Account Type</Text>
            <Text style={styles.roleSelectionSubtitle}>
              Choose whether you're a clinic or a patient
            </Text>

            <TouchableOpacity
              style={styles.roleButton}
              onPress={() => handleGoogleRoleSelected("clinic")}
              disabled={isAuthenticating}
            >
              <Ionicons name="business" size={32} color="#1a8e2d" />
              <Text style={styles.roleButtonText}>Clinic/Pharmacy</Text>
              <Text style={styles.roleButtonSubtext}>Manage medicines & inventory</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.roleButton}
              onPress={() => handleGoogleRoleSelected("patient")}
              disabled={isAuthenticating}
            >
              <Ionicons name="person" size={32} color="#1a8e2d" />
              <Text style={styles.roleButtonText}>Patient</Text>
              <Text style={styles.roleButtonSubtext}>Find medicines & track doses</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelRoleButton}
              onPress={() => setShowGoogleRoleSelection(false)}
              disabled={isAuthenticating}
            >
              <Text style={styles.cancelRoleButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  content: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  iconContainer: {
    width: 120,
    height: 120,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 60,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 36,
    fontWeight: "bold",
    color: "white",
    marginBottom: 10,
    textShadowColor: "rgba(0, 0, 0, 0.2)",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  subtitle: {
    fontSize: 18,
    color: "rgba(255, 255, 255, 0.9)",
    marginBottom: 40,
    textAlign: "center",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 30,
    width: width - 40,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  instructionText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    marginBottom: 30,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    marginBottom: 15,
    paddingHorizontal: 15,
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
  eyeIcon: {
    padding: 5,
  },
  button: {
    backgroundColor: "#4CAF50",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonIcon: {
    marginRight: 10,
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#e0e0e0",
  },
  dividerText: {
    marginHorizontal: 10,
    color: "#999",
    fontSize: 14,
  },
  googleButton: {
    backgroundColor: "white",
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  googleButtonText: {
    color: "#333",
    fontSize: 16,
    fontWeight: "600",
  },
  toggleButton: {
    marginTop: 20,
  },
  toggleButtonText: {
    color: "#4CAF50",
    fontSize: 14,
    fontWeight: "600",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    padding: 10,
    backgroundColor: "#ffebee",
    borderRadius: 8,
  },
  errorText: {
    color: "#f44336",
    marginLeft: 8,
    fontSize: 14,
  },
  accountTypeContainer: {
    width: "100%",
    marginBottom: 15,
    padding: 15,
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
  },
  accountTypeLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#333",
    marginBottom: 10,
  },
  accountTypeHint: {
    fontSize: 12,
    color: "#666",
    marginTop: 5,
    fontStyle: "italic",
  },
  checkboxContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  checkboxLabel: {
    fontSize: 14,
    color: "#333",
    marginLeft: 10,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  roleSelectionModal: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 24,
    width: "85%",
    maxWidth: 400,
    alignItems: "center",
  },
  roleSelectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
    textAlign: "center",
  },
  roleSelectionSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
  },
  roleButton: {
    width: "100%",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#e0e0e0",
  },
  roleButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
    marginTop: 8,
  },
  roleButtonSubtext: {
    fontSize: 12,
    color: "#999",
    marginTop: 4,
  },
  cancelRoleButton: {
    width: "100%",
    paddingVertical: 12,
    marginTop: 12,
    alignItems: "center",
  },
  cancelRoleButtonText: {
    fontSize: 16,
    color: "#666",
    fontWeight: "600",
  },
});
