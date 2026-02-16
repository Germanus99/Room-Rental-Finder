import React from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";

function ProfileMenuItem({
  icon,
  label,
  onPress,
  color,
  showChevron = true,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  color?: string;
  showChevron?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.menuItem, pressed && { opacity: 0.7 }]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={22} color={color || Colors.text} />
      <Text style={[styles.menuLabel, color ? { color } : undefined]}>{label}</Text>
      {showChevron && (
        <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
      )}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          if (Platform.OS !== "web")
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await logout();
        },
      },
    ]);
  };

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <View style={styles.emptyState}>
          <View style={styles.avatarPlaceholder}>
            <Ionicons name="person-outline" size={40} color={Colors.textTertiary} />
          </View>
          <Text style={styles.emptyTitle}>Not signed in</Text>
          <Text style={styles.emptyText}>Sign in to access your profile</Text>
          <Pressable
            style={styles.signInBtn}
            onPress={() => router.push("/(auth)/login")}
          >
            <Text style={styles.signInBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const isAdmin = user.userType === "admin";

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + webTopInset }]}
      contentContainerStyle={{ paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.profileSection}>
        <View style={[styles.avatar, isAdmin && { backgroundColor: Colors.error }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.profileEmail}>{user.email}</Text>
        <View style={[styles.roleBadge, isAdmin && { backgroundColor: "#FEE2E2" }]}>
          <Ionicons
            name={isAdmin ? "shield" : user.userType === "landlord" ? "home" : "search"}
            size={14}
            color={isAdmin ? Colors.error : Colors.primary}
          />
          <Text style={[styles.roleText, isAdmin && { color: Colors.error }]}>
            {isAdmin ? "Admin" : user.userType === "landlord" ? "Landlord" : "Renter"}
          </Text>
        </View>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.menuCard}>
          <ProfileMenuItem
            icon="person-outline"
            label="Edit Profile"
            onPress={() => router.push("/profile/edit")}
          />
          {user.userType === "landlord" && (
            <ProfileMenuItem
              icon="add-circle-outline"
              label="Add New Room"
              onPress={() => router.push("/room/create")}
            />
          )}
          <ProfileMenuItem
            icon="calendar-outline"
            label={user.userType === "landlord" ? "View Bookings" : "My Bookings"}
            onPress={() => router.push("/(tabs)/bookings")}
          />
          {user.userType === "landlord" && (
            <ProfileMenuItem
              icon="business-outline"
              label="My Listings"
              onPress={() => router.push("/(tabs)/listings")}
            />
          )}
        </View>
      </View>

      {isAdmin && (
        <View style={styles.menuSection}>
          <Text style={styles.sectionTitle}>Administration</Text>
          <View style={styles.menuCard}>
            <ProfileMenuItem
              icon="shield-checkmark-outline"
              label="Admin Panel"
              onPress={() => router.push("/admin")}
            />
          </View>
        </View>
      )}

      <View style={styles.menuSection}>
        <Text style={styles.sectionTitle}>More</Text>
        <View style={styles.menuCard}>
          <ProfileMenuItem
            icon="information-circle-outline"
            label="About RoomRental"
            onPress={() =>
              Alert.alert("RoomRental", "Find and rent rooms easily.\nVersion 1.0.0")
            }
          />
          <ProfileMenuItem
            icon="log-out-outline"
            label="Sign Out"
            onPress={handleLogout}
            color={Colors.error}
            showChevron={false}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  profileSection: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
    gap: 6,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  avatarText: {
    fontSize: 28,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#fff",
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceElevated,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  profileName: {
    fontSize: 22,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  profileEmail: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 4,
  },
  roleText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.primary,
  },
  menuSection: {
    paddingHorizontal: 20,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingLeft: 4,
  },
  menuCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.text,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingBottom: 100,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.text,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
  },
  signInBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginTop: 8,
  },
  signInBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
