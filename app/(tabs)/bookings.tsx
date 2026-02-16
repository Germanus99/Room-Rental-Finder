import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  StyleSheet,
  Platform,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import {
  getBookingsByRenter,
  getBookingsForLandlord,
  getRoom,
  updateBookingStatus,
  type Booking,
  type Room,
} from "@/lib/storage";

interface BookingWithRoom extends Booking {
  room?: Room;
}

function StatusBadge({ status }: { status: string }) {
  const config = {
    pending: { color: Colors.warning, bg: "#FEF3C7", label: "Pending" },
    confirmed: { color: Colors.success, bg: "#D1FAE5", label: "Confirmed" },
    cancelled: { color: Colors.error, bg: "#FEE2E2", label: "Cancelled" },
  }[status] || { color: Colors.textTertiary, bg: Colors.surfaceElevated, label: status };

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: config.color }]} />
      <Text style={[styles.badgeText, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

function BookingCard({
  booking,
  isLandlord,
  onStatusChange,
}: {
  booking: BookingWithRoom;
  isLandlord: boolean;
  onStatusChange: () => void;
}) {
  const handleConfirm = async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await updateBookingStatus(booking.id, "confirmed");
      onStatusChange();
    } catch (e: any) {
      Alert.alert("Error", e.message);
    }
  };

  const handleCancel = () => {
    Alert.alert("Cancel Booking", "Are you sure?", [
      { text: "No", style: "cancel" },
      {
        text: "Yes, Cancel",
        style: "destructive",
        onPress: async () => {
          try {
            await updateBookingStatus(booking.id, "cancelled");
            onStatusChange();
          } catch (e: any) {
            Alert.alert("Error", e.message);
          }
        },
      },
    ]);
  };

  return (
    <Pressable
      style={styles.bookingCard}
      onPress={() => {
        if (booking.roomId) {
          router.push({ pathname: "/room/[id]", params: { id: booking.roomId } });
        }
      }}
    >
      <View style={styles.bookingHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bookingTitle} numberOfLines={1}>
            {booking.room?.title || "Room"}
          </Text>
          {isLandlord && (
            <Text style={styles.bookingRenter}>
              <Ionicons name="person-outline" size={13} color={Colors.textSecondary} />{" "}
              {booking.renterName}
            </Text>
          )}
        </View>
        <StatusBadge status={booking.status} />
      </View>

      <View style={styles.bookingMeta}>
        {booking.room && (
          <View style={styles.metaItem}>
            <Ionicons name="location-outline" size={14} color={Colors.textTertiary} />
            <Text style={styles.metaText}>{booking.room.location}</Text>
          </View>
        )}
        <View style={styles.metaItem}>
          <Ionicons name="time-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.metaText}>
            {new Date(booking.bookedAt).toLocaleDateString()}
          </Text>
        </View>
        {booking.room && (
          <View style={styles.metaItem}>
            <Ionicons name="cash-outline" size={14} color={Colors.textTertiary} />
            <Text style={styles.metaText}>${booking.room.price}/mo</Text>
          </View>
        )}
      </View>

      {booking.status === "pending" && (
        <View style={styles.bookingActions}>
          {isLandlord && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                styles.confirmBtn,
                pressed && { opacity: 0.8 },
              ]}
              onPress={handleConfirm}
            >
              <Ionicons name="checkmark" size={18} color="#fff" />
              <Text style={styles.actionBtnTextLight}>Confirm</Text>
            </Pressable>
          )}
          <Pressable
            style={({ pressed }) => [
              styles.actionBtn,
              styles.cancelBtn,
              pressed && { opacity: 0.8 },
            ]}
            onPress={handleCancel}
          >
            <Ionicons name="close" size={18} color={Colors.error} />
            <Text style={[styles.actionBtnText, { color: Colors.error }]}>Cancel</Text>
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

export default function BookingsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingWithRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const isLandlord = user?.userType === "landlord";

  const loadBookings = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const data = isLandlord
        ? await getBookingsForLandlord(user.id)
        : await getBookingsByRenter(user.id);

      const withRooms = await Promise.all(
        data.map(async (b) => {
          const room = await getRoom(b.roomId);
          return { ...b, room };
        })
      );
      setBookings(withRooms);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, isLandlord]);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings])
  );

  const webTopInset = Platform.OS === "web" ? 67 : 0;

  if (!user) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <View style={styles.emptyState}>
          <Ionicons name="person-outline" size={56} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>Sign in required</Text>
          <Text style={styles.emptyText}>Sign in to view your bookings</Text>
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

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {isLandlord ? "Booking Requests" : "My Bookings"}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <BookingCard
              booking={item}
              isLandlord={isLandlord}
              onStatusChange={loadBookings}
            />
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadBookings();
              }}
              tintColor={Colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="calendar-outline" size={56} color={Colors.textTertiary} />
              <Text style={styles.emptyTitle}>No bookings yet</Text>
              <Text style={styles.emptyText}>
                {isLandlord
                  ? "Booking requests from renters will appear here"
                  : "Book a room to see your bookings here"}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  listContent: { paddingHorizontal: 20, gap: 12 },
  bookingCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 12,
  },
  bookingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  bookingTitle: {
    fontSize: 17,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.text,
  },
  bookingRenter: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 6,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  bookingMeta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textTertiary,
  },
  bookingActions: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 4,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 6,
  },
  confirmBtn: {
    backgroundColor: Colors.success,
  },
  cancelBtn: {
    backgroundColor: "#FEE2E2",
  },
  actionBtnText: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  actionBtnTextLight: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: "#fff",
  },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    gap: 12,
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
    textAlign: "center",
    paddingHorizontal: 40,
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
