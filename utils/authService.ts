import {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithCredential,
  onAuthStateChanged,
  PhoneAuthProvider,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  User
} from "../config/firebase";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserProfile,
  getUserProfile,
  UserRole,
  UserProfile
} from "./firebaseService";

// For phone auth verification
export let recaptchaVerifier: RecaptchaVerifier | null = null;

// Complete the authentication session
WebBrowser.maybeCompleteAuthSession();

// Google OAuth Configuration
// Using Firebase Web Client ID for Expo
const WEB_CLIENT_ID = "15279474585-0d830ecfc797866c79b508.apps.googleusercontent.com"; // From Firebase config
const IOS_CLIENT_ID = "15279474585-0d830ecfc797866c79b508.apps.googleusercontent.com"; // Same as web for Expo Go
const ANDROID_CLIENT_ID = "15279474585-0d830ecfc797866c79b508.apps.googleusercontent.com"; // Same as web for Expo Go

export interface AuthService {
  signUpWithEmail: (email: string, password: string, role: UserRole, displayName?: string) => Promise<{ user: User; profile: UserProfile }>;
  signUpWithPhone: (phoneNumber: string, role: UserRole, displayName?: string) => Promise<string>; // Returns verification ID
  verifyPhoneOTP: (verificationId: string, otp: string, role: UserRole, displayName?: string) => Promise<{ user: User; profile: UserProfile }>;
  signInWithEmail: (email: string, password: string) => Promise<{ user: User; profile: UserProfile }>;
  signInWithPhone: (phoneNumber: string) => Promise<string>; // Returns verification ID
  verifyPhoneOTPLogin: (verificationId: string, otp: string) => Promise<{ user: User; profile: UserProfile }>;
  signInWithGoogle: (role: UserRole) => Promise<{ user: User; profile: UserProfile }>;
  signOut: () => Promise<void>;
  onAuthChange: (callback: (user: User | null) => void) => () => void;
  getCurrentUser: () => User | null;
  getUserProfile: (userId: string) => Promise<UserProfile | null>;
}

// Sign up with email and password
export async function signUpWithEmail(
  email: string,
  password: string,
  role: UserRole,
  displayName?: string
): Promise<{ user: User; profile: UserProfile }> {
  try {
    console.log("Starting signup with:", { email, role, displayName });

    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    console.log("User created in Firebase Auth:", user.uid);

    // Create user profile in Firestore
    console.log("Creating user profile in Firestore...");
    const profile = await createUserProfile(user.uid, email, role, displayName);

    console.log("User profile created successfully:", profile);

    return { user, profile };
  } catch (error: any) {
    console.error("Error signing up:", error);
    throw new Error(error.message || "Failed to sign up");
  }
}

// Sign up with phone number (Step 1: Send OTP)
export async function signUpWithPhone(
  phoneNumber: string,
  role: UserRole,
  displayName?: string
): Promise<string> {
  try {
    console.log("Sending OTP to:", phoneNumber);

    // Note: For production, you need to set up Firebase phone auth properly
    // This is a placeholder - Firebase phone auth requires reCAPTCHA verification
    // For now, we'll store the data and return a mock verification ID

    // In a real implementation, you would use:
    // const confirmation = await signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier);
    // return confirmation.verificationId;

    // For demo purposes, return a mock verification ID
    const mockVerificationId = `mock-${Date.now()}`;

    // Store signup data temporarily (in production, use secure storage)
    await AsyncStorage.setItem(`phone-signup-${mockVerificationId}`, JSON.stringify({
      phoneNumber,
      role,
      displayName,
    }));

    return mockVerificationId;
  } catch (error: any) {
    console.error("Error sending OTP:", error);
    throw new Error(error.message || "Failed to send OTP");
  }
}

// Verify phone OTP for signup (Step 2: Verify OTP)
export async function verifyPhoneOTP(
  verificationId: string,
  otp: string,
  role: UserRole,
  displayName?: string
): Promise<{ user: User; profile: UserProfile }> {
  try {
    console.log("Verifying OTP...");

    // For demo purposes, accept any 6-digit OTP
    if (otp.length !== 6) {
      throw new Error("Invalid OTP. Please enter a 6-digit code.");
    }

    // Get stored signup data
    const signupDataStr = await AsyncStorage.getItem(`phone-signup-${verificationId}`);
    if (!signupDataStr) {
      throw new Error("Verification session expired. Please try again.");
    }

    const signupData = JSON.parse(signupDataStr);

    // In production, verify the OTP with Firebase
    // const credential = PhoneAuthProvider.credential(verificationId, otp);
    // const userCredential = await signInWithCredential(auth, credential);

    // For demo: Create user with email (using phone as email)
    const email = `${signupData.phoneNumber.replace(/\+/g, '')}@phone.user`;
    const password = `phone-${otp}-${Date.now()}`; // Temporary password

    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Create user profile
    const profile = await createUserProfile(
      user.uid,
      signupData.phoneNumber, // Store phone number as email
      signupData.role,
      signupData.displayName
    );

    // Clean up temporary data
    await AsyncStorage.removeItem(`phone-signup-${verificationId}`);

    return { user, profile };
  } catch (error: any) {
    console.error("Error verifying OTP:", error);
    throw new Error(error.message || "Failed to verify OTP");
  }
}

// Sign in with phone number (Step 1: Send OTP)
export async function signInWithPhone(phoneNumber: string): Promise<string> {
  try {
    console.log("Sending login OTP to:", phoneNumber);

    // For demo purposes, return a mock verification ID
    const mockVerificationId = `mock-login-${Date.now()}`;

    // Store phone number temporarily
    await AsyncStorage.setItem(`phone-login-${mockVerificationId}`, phoneNumber);

    return mockVerificationId;
  } catch (error: any) {
    console.error("Error sending login OTP:", error);
    throw new Error(error.message || "Failed to send OTP");
  }
}

// Verify phone OTP for login (Step 2: Verify OTP)
export async function verifyPhoneOTPLogin(
  verificationId: string,
  otp: string
): Promise<{ user: User; profile: UserProfile }> {
  try {
    console.log("Verifying login OTP...");

    // For demo purposes, accept any 6-digit OTP
    if (otp.length !== 6) {
      throw new Error("Invalid OTP. Please enter a 6-digit code.");
    }

    // Get stored phone number
    const phoneNumber = await AsyncStorage.getItem(`phone-login-${verificationId}`);
    if (!phoneNumber) {
      throw new Error("Verification session expired. Please try again.");
    }

    // For demo: Sign in with email (using phone as email)
    const email = `${phoneNumber.replace(/\+/g, '')}@phone.user`;
    const password = `phone-${otp}-${Date.now()}`; // This won't work for existing users

    // Try to find user by phone number in Firestore
    // In production, you would use Firebase phone auth

    // For now, throw error - user needs to use the password they set during signup
    throw new Error("Phone login not fully implemented. Please use email login.");

  } catch (error: any) {
    console.error("Error verifying login OTP:", error);
    throw new Error(error.message || "Failed to verify OTP");
  }
}

// Sign in with email and password
export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: User; profile: UserProfile }> {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Get user profile from Firestore (auto-detect role)
    const profile = await getUserProfile(user.uid);

    if (!profile) {
      throw new Error("User profile not found. Please contact support.");
    }

    console.log("User logged in with role:", profile.role);

    return { user, profile };
  } catch (error: any) {
    console.error("Error signing in:", error);
    throw new Error(error.message || "Failed to sign in");
  }
}

// Sign out
export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error: any) {
    console.error("Error signing out:", error);
    throw new Error(error.message || "Failed to sign out");
  }
}

// Get current user
export function getCurrentUser(): User | null {
  return auth.currentUser;
}

// Listen to auth state changes
export function onAuthChange(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

// Google Sign-In with Expo
export async function signInWithGoogle(
  role: UserRole,
  promptAsync: () => Promise<any>
): Promise<{ user: User; profile: UserProfile }> {
  try {
    const result = await promptAsync();

    if (result?.type !== "success") {
      throw new Error("Google sign-in was cancelled");
    }

    const { id_token } = result.params;

    if (!id_token) {
      throw new Error("No ID token received from Google");
    }

    // Create Firebase credential
    const credential = GoogleAuthProvider.credential(id_token);
    const userCredential = await signInWithCredential(auth, credential);
    const user = userCredential.user;

    // Check if user profile exists
    let profile = await getUserProfile(user.uid);

    // If profile doesn't exist, create one (new user)
    if (!profile) {
      profile = await createUserProfile(
        user.uid,
        user.email || '',
        role,
        user.displayName || undefined
      );
    }

    return { user, profile };
  } catch (error: any) {
    console.error("Error signing in with Google:", error);
    throw new Error(error.message || "Failed to sign in with Google");
  }
}

// Hook for Google authentication
export function useGoogleAuth() {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    androidClientId: ANDROID_CLIENT_ID,
  });

  return { request, response, promptAsync };
}

export const authService: AuthService = {
  signUpWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOut: signOutUser,
  onAuthChange,
  getCurrentUser,
  getUserProfile,
};
