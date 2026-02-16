import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Modal,
} from "react-native";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getRooms, searchRooms, getAverageRating, type Room } from "@/lib/storage";

function StarRating({ rating, size = 12 }: { rating: number; size?: number }) {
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

function RoomCard({ room, rating }: { room: Room; rating: { average: number; count: number } }) {
  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push({ pathname: "/room/[id]", params: { id: room.id } });
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={handlePress}
    >
      {room.imageUri ? (
        <Image
          source={{ uri: room.imageUri }}
          style={styles.cardImage}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.cardImage, styles.placeholderImage]}>
          <Ionicons name="image-outline" size={40} color={Colors.textTertiary} />
        </View>
      )}
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {room.title}
          </Text>
          <Text style={styles.cardPrice}>
            ${room.price}
            <Text style={styles.cardPriceUnit}>/mo</Text>
          </Text>
        </View>
        <View style={styles.cardLocation}>
          <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.cardLocationText} numberOfLines={1}>
            {room.location}
          </Text>
        </View>
        {rating.count > 0 && (
          <View style={styles.ratingRow}>
            <StarRating rating={rating.average} />
            <Text style={styles.ratingText}>
              {rating.average.toFixed(1)} ({rating.count})
            </Text>
          </View>
        )}
        <Text style={styles.cardDesc} numberOfLines={2}>
          {room.description}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [ratings, setRatings] = useState<Record<string, { average: number; count: number }>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [activeMinPrice, setActiveMinPrice] = useState<number | undefined>();
  const [activeMaxPrice, setActiveMaxPrice] = useState<number | undefined>();
  const [filterCount, setFilterCount] = useState(0);

  const loadRooms = useCallback(async () => {
    try {
      const data = await searchRooms(query.trim(), activeMinPrice, activeMaxPrice);
      setRooms(data);
      const ratingsMap: Record<string, { average: number; count: number }> = {};
      await Promise.all(
        data.map(async (room) => {
          ratingsMap[room.id] = await getAverageRating(room.id);
        })
      );
      setRatings(ratingsMap);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query, activeMinPrice, activeMaxPrice]);

  useFocusEffect(
    useCallback(() => {
      loadRooms();
    }, [loadRooms])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRooms();
  };

  const applyFilters = () => {
    const min = minPrice ? parseFloat(minPrice) : undefined;
    const max = maxPrice ? parseFloat(maxPrice) : undefined;
    setActiveMinPrice(min);
    setActiveMaxPrice(max);
    let count = 0;
    if (min !== undefined) count++;
    if (max !== undefined) count++;
    setFilterCount(count);
    setShowFilter(false);
  };

  const clearFilters = () => {
    setMinPrice("");
    setMaxPrice("");
    setActiveMinPrice(undefined);
    setActiveMaxPrice(undefined);
    setFilterCount(0);
    setShowFilter(false);
  };

  const webTopInset = Platform.OS === "web" ? 67 : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>
            {user ? `Hi, ${user.name.split(" ")[0]}` : "Find Your Room"}
          </Text>
          <Text style={styles.headerSubtitle}>Discover the perfect space</Text>
        </View>
        {!user && (
          <Pressable
            style={styles.authBtn}
            onPress={() => router.push("/(auth)/login")}
          >
            <Ionicons name="person-circle-outline" size={32} color={Colors.primary} />
          </Pressable>
        )}
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={Colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or location..."
            placeholderTextColor={Colors.textTertiary}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")}>
              <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
            </Pressable>
          )}
        </View>
        <Pressable
          style={[styles.filterBtn, filterCount > 0 && styles.filterBtnActive]}
          onPress={() => setShowFilter(true)}
        >
          <Ionicons
            name="options-outline"
            size={22}
            color={filterCount > 0 ? "#fff" : Colors.text}
          />
          {filterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{filterCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <RoomCard
              room={item}
              rating={ratings[item.id] || { average: 0, count: 0 }}
            />
          )}
          contentContainerStyle={[styles.listContent, { paddingBottom: 100 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="home-outline" size={56} color={Colors.textTertiary} />
              <Text style={styles.emptyTitle}>No rooms found</Text>
              <Text style={styles.emptyText}>
                {query || filterCount > 0
                  ? "Try adjusting your search or filters"
                  : "Rooms will appear here when landlords list them"}
              </Text>
              {filterCount > 0 && (
                <Pressable style={styles.clearBtn} onPress={clearFilters}>
                  <Text style={styles.clearBtnText}>Clear Filters</Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      <Modal
        visible={showFilter}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilter(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter Rooms</Text>
              <Pressable onPress={() => setShowFilter(false)}>
                <Ionicons name="close" size={24} color={Colors.text} />
              </Pressable>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Price Range ($/month)</Text>
              <View style={styles.priceRow}>
                <View style={styles.priceInputWrap}>
                  <Text style={styles.pricePrefix}>$</Text>
                  <TextInput
                    style={styles.priceInput}
                    value={minPrice}
                    onChangeText={setMinPrice}
                    placeholder="Min"
                    placeholderTextColor={Colors.textTertiary}
                    keyboardType="numeric"
                  />
                </View>
                <Text style={styles.priceDash}>-</Text>
                <View style={styles.priceInputWrap}>
                  <Text style={styles.pricePrefix}>$</Text>
                  <TextInput
                    style={styles.priceInput}
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                    placeholder="Max"
                    placeholderTextColor={Colors.textTertiary}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>

            <View style={styles.filterActions}>
              <Pressable
                style={({ pressed }) => [styles.filterClearBtn, pressed && { opacity: 0.7 }]}
                onPress={clearFilters}
              >
                <Text style={styles.filterClearText}>Clear All</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.filterApplyBtn, pressed && { opacity: 0.85 }]}
                onPress={applyFilters}
              >
                <Text style={styles.filterApplyText}>Apply Filters</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  greeting: {
    fontSize: 24,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  authBtn: { padding: 4 },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginVertical: 12,
    gap: 10,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
  },
  searchIcon: { marginRight: 10 },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.text,
  },
  filterBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.error,
    justifyContent: "center",
    alignItems: "center",
  },
  filterBadgeText: {
    fontSize: 10,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#fff",
  },
  listContent: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.98 }] },
  cardImage: {
    width: "100%",
    height: 200,
    backgroundColor: Colors.surfaceElevated,
  },
  placeholderImage: { justifyContent: "center", alignItems: "center" },
  cardContent: { padding: 16, gap: 6 },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
    flex: 1,
    marginRight: 8,
  },
  cardPrice: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.primary,
  },
  cardPriceUnit: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
  },
  cardLocation: { flexDirection: "row", alignItems: "center", gap: 4 },
  cardLocationText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    flex: 1,
  },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  ratingText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.textSecondary,
  },
  cardDesc: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  emptyState: { alignItems: "center", paddingTop: 80, gap: 12 },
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
  clearBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
    marginTop: 4,
  },
  clearBtnText: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  filterSection: { gap: 12, marginBottom: 24 },
  filterLabel: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.text,
  },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  priceInputWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
  },
  pricePrefix: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans_500Medium",
    color: Colors.textTertiary,
    marginRight: 4,
  },
  priceInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.text,
  },
  priceDash: {
    fontSize: 18,
    color: Colors.textTertiary,
    fontFamily: "PlusJakartaSans_500Medium",
  },
  filterActions: {
    flexDirection: "row",
    gap: 12,
  },
  filterClearBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Colors.surfaceElevated,
    alignItems: "center",
  },
  filterClearText: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans_600SemiBold",
    color: Colors.textSecondary,
  },
  filterApplyBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: "center",
  },
  filterApplyText: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans_700Bold",
    color: "#fff",
  },
});
