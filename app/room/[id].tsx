import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import {
  getRoom,
  createBooking,
  getBookingsForRoom,
  type Room,
  type Booking,
} from "@/lib/storage";

export default function RoomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const r = await getRoom(id);
      setRoom(r || null);
      if (r) {
        const b = await getBookingsForRoom(id);
        setBookings(b);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleBook = async () => {
    if (!user) {
      router.push("/(auth)/login");
      return;
    }
    if (!room) return;

    if (Platform.OS !== "web")
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    setBooking(true);
    try {
      await createBooking(room.id, user.id, user.name);
      Alert.alert("Booked!", "Your booking request has been sent to the landlord.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert("Booking Failed", e.message);
    } finally {
      setBooking(false);
    }
  };

  const isOwner = user && room && user.id === room.landlordId;
  const isRenter = user?.userType === "renter";
  const hasActiveBooking =
    user &&
    bookings.some(
      (b) => b.renterId === user.id && b.status !== "cancelled"
    );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!room) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Ionicons name="alert-circle-outline" size={56} color={Colors.textTertiary} />
        <Text style={styles.errorText}>Room not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <View style={styles.imageContainer}>
          {room.imageUri ? (
            <Image
              source={{ uri: room.imageUri }}
              style={styles.heroImage}
              contentFit="cover"
              transition={300}
            />
          ) : (
            <View style={[styles.heroImage, styles.placeholderImage]}>
              <Ionicons name="image-outline" size={56} color={Colors.textTertiary} />
            </View>
          )}
          <Pressable
            style={[styles.navBtn, { top: insets.top + 8, left: 16 }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          {isOwner && (
            <Pressable
              style={[styles.navBtn, { top: insets.top + 8, right: 16 }]}
              onPress={() =>
                router.push({ pathname: "/room/edit/[id]", params: { id: room.id } })
              }
            >
              <Ionicons name="create-outline" size={22} color={Colors.text} />
            </Pressable>
          )}
        </View>

        <View style={styles.content}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{room.title}</Text>
              <View style={styles.locationRow}>
                <Ionicons
                  name="location"
                  size={16}
                  color={Colors.primary}
                />
                <Text style={styles.locationText}>{room.location}</Text>
              </View>
            </View>
            <View style={styles.priceTag}>
              <Text style={styles.priceAmount}>${room.price}</Text>
              <Text style={styles.priceUnit}>/month</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{room.description}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Listed by</Text>
            <View style={styles.landlordRow}>
              <View style={styles.landlordAvatar}>
                <Ionicons name="person" size={18} color="#fff" />
              </View>
              <Text style={styles.landlordName}>{room.landlordName}</Text>
            </View>
          </View>

          {isOwner && bookings.length > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  Bookings ({bookings.length})
                </Text>
                {bookings.map((b) => (
                  <View key={b.id} style={styles.bookingItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bookingName}>{b.renterName}</Text>
                      <Text style={styles.bookingDate}>
                        {new Date(b.bookedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            b.status === "confirmed"
                              ? "#D1FAE5"
                              : b.status === "cancelled"
                              ? "#FEE2E2"
                              : "#FEF3C7",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color:
                              b.status === "confirmed"
                                ? Colors.success
                                : b.status === "cancelled"
                                ? Colors.error
                                : Colors.warning,
                          },
                        ]}
                      >
                        {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {!isOwner && (
        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.bottomPriceCol}>
            <Text style={styles.bottomPrice}>${room.price}</Text>
            <Text style={styles.bottomPriceUnit}>per month</Text>
          </View>
          {hasActiveBooking ? (
            <View style={styles.bookedBadge}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              <Text style={styles.bookedText}>Booked</Text>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.bookBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                booking && { opacity: 0.6 },
              ]}
              onPress={handleBook}
              disabled={booking}
            >
              {booking ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.bookBtnText}>
                  {user ? "Book Now" : "Sign In to Book"}
                </Text>
              )}
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { justifyContent: "center", alignItems: "center", gap: 12 },
  imageContainer: { position: "relative" },
  heroImage: {
    width: "100%",
    height: 300,
    backgroundColor: Colors.surfaceElevated,
  },
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
  },
  navBtn: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  content: { padding: 20, gap: 20 },
  titleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  locationText: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
  },
  priceTag: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: "center",
  },
  priceAmount: {
    fontSize: 22,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.primary,
  },
  priceUnit: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.primaryDark,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
  },
  section: { gap: 10 },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.text,
  },
  description: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    lineHeight: 24,
  },
  landlordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  landlordAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  landlordName: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.text,
  },
  bookingItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceElevated,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  bookingName: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.text,
  },
  bookingDate: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textTertiary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 5,
  },
  bottomPriceCol: { gap: 2 },
  bottomPrice: {
    fontSize: 22,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  bottomPriceUnit: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
  },
  bookBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 14,
  },
  bookBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "PlusJakartaSans_700Bold",
  },
  bookedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#D1FAE5",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 14,
  },
  bookedText: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.success,
  },
  errorText: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.textSecondary,
  },
  backButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  backButtonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "PlusJakartaSans_600SemiBold",
  },
});
