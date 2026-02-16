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
  TextInput,
  Modal,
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
  getReviewsForRoom,
  getAverageRating,
  createReview,
  type Room,
  type Booking,
  type Review,
} from "@/lib/storage";

function StarRatingInput({ rating, onRate }: { rating: number; onRate: (r: number) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Pressable key={star} onPress={() => onRate(star)}>
          <Ionicons
            name={rating >= star ? "star" : "star-outline"}
            size={32}
            color="#F59E0B"
          />
        </Pressable>
      ))}
    </View>
  );
}

function StarRatingDisplay({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Ionicons
          key={star}
          name={rating >= star ? "star" : rating >= star - 0.5 ? "star-half" : "star-outline"}
          size={size}
          color="#F59E0B"
        />
      ))}
    </View>
  );
}

function ReviewItem({ review }: { review: Review }) {
  const initials = review.userName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <View style={detailStyles.reviewItem}>
      <View style={detailStyles.reviewHeader}>
        <View style={detailStyles.reviewAvatar}>
          <Text style={detailStyles.reviewAvatarText}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={detailStyles.reviewName}>{review.userName}</Text>
          <Text style={detailStyles.reviewDate}>
            {new Date(review.createdAt).toLocaleDateString()}
          </Text>
        </View>
        <StarRatingDisplay rating={review.rating} size={14} />
      </View>
      {review.comment.length > 0 && (
        <Text style={detailStyles.reviewComment}>{review.comment}</Text>
      )}
    </View>
  );
}

export default function RoomDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [avgRating, setAvgRating] = useState({ average: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      const r = await getRoom(id);
      setRoom(r || null);
      if (r) {
        const [b, rv, ar] = await Promise.all([
          getBookingsForRoom(id),
          getReviewsForRoom(id),
          getAverageRating(id),
        ]);
        setBookings(b);
        setReviews(rv);
        setAvgRating(ar);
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
        { text: "OK", onPress: () => loadData() },
      ]);
    } catch (e: any) {
      Alert.alert("Booking Failed", e.message);
    } finally {
      setBooking(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!user || !room) return;
    setSubmittingReview(true);
    try {
      await createReview(room.id, user.id, user.name, reviewRating, reviewComment.trim());
      if (Platform.OS !== "web")
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowReviewModal(false);
      setReviewRating(5);
      setReviewComment("");
      loadData();
    } catch (e: any) {
      Alert.alert("Review Failed", e.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const isOwner = user && room && user.id === room.landlordId;
  const isRenter = user?.userType === "renter";
  const hasActiveBooking =
    user && bookings.some((b) => b.renterId === user.id && b.status !== "cancelled");
  const hasReviewed = user && reviews.some((r) => r.userId === user.id);
  const hasConfirmedBooking =
    user && bookings.some((b) => b.renterId === user.id && b.status === "confirmed");
  const canReview = user && !isOwner && !hasReviewed && hasConfirmedBooking;

  if (loading) {
    return (
      <View style={[detailStyles.container, detailStyles.centered]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!room) {
    return (
      <View style={[detailStyles.container, detailStyles.centered]}>
        <Ionicons name="alert-circle-outline" size={56} color={Colors.textTertiary} />
        <Text style={detailStyles.errorText}>Room not found</Text>
        <Pressable style={detailStyles.backButton} onPress={() => router.back()}>
          <Text style={detailStyles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={detailStyles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={detailStyles.imageContainer}>
          {room.imageUri ? (
            <Image source={{ uri: room.imageUri }} style={detailStyles.heroImage} contentFit="cover" transition={300} />
          ) : (
            <View style={[detailStyles.heroImage, detailStyles.placeholderImage]}>
              <Ionicons name="image-outline" size={56} color={Colors.textTertiary} />
            </View>
          )}
          <Pressable
            style={[detailStyles.navBtn, { top: insets.top + 8, left: 16 }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          {isOwner && (
            <Pressable
              style={[detailStyles.navBtn, { top: insets.top + 8, right: 16 }]}
              onPress={() => router.push({ pathname: "/room/edit/[id]", params: { id: room.id } })}
            >
              <Ionicons name="create-outline" size={22} color={Colors.text} />
            </Pressable>
          )}
        </View>

        <View style={detailStyles.content}>
          <View style={detailStyles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={detailStyles.title}>{room.title}</Text>
              <View style={detailStyles.locationRow}>
                <Ionicons name="location" size={16} color={Colors.primary} />
                <Text style={detailStyles.locationText}>{room.location}</Text>
              </View>
              {avgRating.count > 0 && (
                <View style={detailStyles.ratingOverview}>
                  <StarRatingDisplay rating={avgRating.average} />
                  <Text style={detailStyles.ratingOverviewText}>
                    {avgRating.average.toFixed(1)} ({avgRating.count} review{avgRating.count !== 1 ? "s" : ""})
                  </Text>
                </View>
              )}
            </View>
            <View style={detailStyles.priceTag}>
              <Text style={detailStyles.priceAmount}>${room.price}</Text>
              <Text style={detailStyles.priceUnit}>/month</Text>
            </View>
          </View>

          <View style={detailStyles.divider} />

          <View style={detailStyles.section}>
            <Text style={detailStyles.sectionTitle}>Description</Text>
            <Text style={detailStyles.description}>{room.description}</Text>
          </View>

          <View style={detailStyles.divider} />

          <View style={detailStyles.section}>
            <Text style={detailStyles.sectionTitle}>Listed by</Text>
            <View style={detailStyles.landlordRow}>
              <View style={detailStyles.landlordAvatar}>
                <Ionicons name="person" size={18} color="#fff" />
              </View>
              <Text style={detailStyles.landlordName}>{room.landlordName}</Text>
            </View>
          </View>

          {isOwner && bookings.length > 0 && (
            <>
              <View style={detailStyles.divider} />
              <View style={detailStyles.section}>
                <Text style={detailStyles.sectionTitle}>Bookings ({bookings.length})</Text>
                {bookings.map((b) => (
                  <View key={b.id} style={detailStyles.bookingItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={detailStyles.bookingName}>{b.renterName}</Text>
                      <Text style={detailStyles.bookingDate}>
                        {new Date(b.bookedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <View
                      style={[
                        detailStyles.statusBadge,
                        {
                          backgroundColor:
                            b.status === "confirmed" ? "#D1FAE5" : b.status === "cancelled" ? "#FEE2E2" : "#FEF3C7",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          detailStyles.statusText,
                          {
                            color:
                              b.status === "confirmed" ? Colors.success : b.status === "cancelled" ? Colors.error : Colors.warning,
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

          <View style={detailStyles.divider} />

          <View style={detailStyles.section}>
            <View style={detailStyles.reviewsHeader}>
              <Text style={detailStyles.sectionTitle}>
                Reviews {reviews.length > 0 ? `(${reviews.length})` : ""}
              </Text>
              {canReview && (
                <Pressable
                  style={detailStyles.writeReviewBtn}
                  onPress={() => setShowReviewModal(true)}
                >
                  <Ionicons name="create-outline" size={16} color={Colors.primary} />
                  <Text style={detailStyles.writeReviewText}>Write Review</Text>
                </Pressable>
              )}
            </View>

            {reviews.length === 0 ? (
              <Text style={detailStyles.noReviews}>No reviews yet</Text>
            ) : (
              reviews.map((r) => <ReviewItem key={r.id} review={r} />)
            )}
          </View>
        </View>
      </ScrollView>

      {!isOwner && (
        <View
          style={[
            detailStyles.bottomBar,
            { paddingBottom: Platform.OS === "web" ? 34 : Math.max(insets.bottom, 16) },
          ]}
        >
          <View style={detailStyles.bottomPriceCol}>
            <Text style={detailStyles.bottomPrice}>${room.price}</Text>
            <Text style={detailStyles.bottomPriceUnit}>per month</Text>
          </View>
          {hasActiveBooking ? (
            <View style={detailStyles.bookedBadge}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              <Text style={detailStyles.bookedText}>Booked</Text>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [
                detailStyles.bookBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
                booking && { opacity: 0.6 },
              ]}
              onPress={handleBook}
              disabled={booking}
            >
              {booking ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={detailStyles.bookBtnText}>
                  {user ? "Book Now" : "Sign In to Book"}
                </Text>
              )}
            </Pressable>
          )}
        </View>
      )}

      <Modal visible={showReviewModal} animationType="slide" transparent onRequestClose={() => setShowReviewModal(false)}>
        <View style={detailStyles.modalOverlay}>
          <View style={detailStyles.modalContent}>
            <View style={detailStyles.modalHeader}>
              <Text style={detailStyles.modalTitle}>Write a Review</Text>
              <Pressable onPress={() => setShowReviewModal(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <View style={detailStyles.modalBody}>
              <Text style={detailStyles.ratingLabel}>Your Rating</Text>
              <StarRatingInput rating={reviewRating} onRate={setReviewRating} />

              <Text style={[detailStyles.ratingLabel, { marginTop: 20 }]}>Your Review</Text>
              <TextInput
                style={detailStyles.reviewInput}
                value={reviewComment}
                onChangeText={setReviewComment}
                placeholder="Share your experience..."
                placeholderTextColor={Colors.textTertiary}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />

              <Pressable
                style={({ pressed }) => [
                  detailStyles.submitReviewBtn,
                  pressed && { opacity: 0.85 },
                  submittingReview && { opacity: 0.6 },
                ]}
                onPress={handleSubmitReview}
                disabled={submittingReview}
              >
                {submittingReview ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={detailStyles.submitReviewText}>Submit Review</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { justifyContent: "center", alignItems: "center", gap: 12 },
  imageContainer: { position: "relative" },
  heroImage: { width: "100%", height: 300, backgroundColor: Colors.surfaceElevated },
  placeholderImage: { justifyContent: "center", alignItems: "center" },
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
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16 },
  title: { fontSize: 24, fontFamily: "PlusJakartaSans_700Bold", color: Colors.text },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  locationText: { fontSize: 15, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textSecondary },
  ratingOverview: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  ratingOverviewText: { fontSize: 14, fontFamily: "PlusJakartaSans_500Medium", color: Colors.textSecondary },
  priceTag: { backgroundColor: Colors.primaryLight, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, alignItems: "center" },
  priceAmount: { fontSize: 22, fontFamily: "PlusJakartaSans_700Bold", color: Colors.primary },
  priceUnit: { fontSize: 12, fontFamily: "PlusJakartaSans_400Regular", color: Colors.primaryDark },
  divider: { height: 1, backgroundColor: Colors.borderLight },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.text },
  description: { fontSize: 15, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textSecondary, lineHeight: 24 },
  landlordRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  landlordAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.accent, justifyContent: "center", alignItems: "center" },
  landlordName: { fontSize: 15, fontFamily: "PlusJakartaSans_500Medium", color: Colors.text },
  bookingItem: { flexDirection: "row", alignItems: "center", backgroundColor: Colors.surfaceElevated, padding: 12, borderRadius: 12, gap: 8 },
  bookingName: { fontSize: 15, fontFamily: "PlusJakartaSans_500Medium", color: Colors.text },
  bookingDate: { fontSize: 13, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textTertiary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontFamily: "PlusJakartaSans_600SemiBold" },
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
  bottomPrice: { fontSize: 22, fontFamily: "PlusJakartaSans_700Bold", color: Colors.text },
  bottomPriceUnit: { fontSize: 13, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textSecondary },
  bookBtn: { backgroundColor: Colors.primary, paddingVertical: 16, paddingHorizontal: 32, borderRadius: 14 },
  bookBtnText: { color: "#fff", fontSize: 16, fontFamily: "PlusJakartaSans_700Bold" },
  bookedBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#D1FAE5", paddingVertical: 12, paddingHorizontal: 20, borderRadius: 14 },
  bookedText: { fontSize: 16, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.success },
  errorText: { fontSize: 18, fontFamily: "PlusJakartaSans_500Medium", color: Colors.textSecondary },
  backButton: { backgroundColor: Colors.primary, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 },
  backButtonText: { color: "#fff", fontSize: 16, fontFamily: "PlusJakartaSans_600SemiBold" },
  reviewsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  writeReviewBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: Colors.primaryLight },
  writeReviewText: { fontSize: 13, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.primary },
  noReviews: { fontSize: 14, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textTertiary },
  reviewItem: { backgroundColor: Colors.surfaceElevated, padding: 14, borderRadius: 14, gap: 10 },
  reviewHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  reviewAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.accent, justifyContent: "center", alignItems: "center" },
  reviewAvatarText: { fontSize: 12, fontFamily: "PlusJakartaSans_700Bold", color: "#fff" },
  reviewName: { fontSize: 14, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.text },
  reviewDate: { fontSize: 12, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textTertiary },
  reviewComment: { fontSize: 14, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textSecondary, lineHeight: 20 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: Colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 20, fontFamily: "PlusJakartaSans_700Bold", color: Colors.text },
  modalBody: { gap: 12 },
  ratingLabel: { fontSize: 15, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.text },
  reviewInput: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.text,
    minHeight: 100,
  },
  submitReviewBtn: { backgroundColor: Colors.primary, paddingVertical: 16, borderRadius: 14, alignItems: "center", marginTop: 8 },
  submitReviewText: { fontSize: 16, fontFamily: "PlusJakartaSans_700Bold", color: "#fff" },
});
