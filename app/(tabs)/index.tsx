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
} from "react-native";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { getRooms, searchRooms, type Room } from "@/lib/storage";

function RoomCard({ room }: { room: Room }) {
  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push({ pathname: "/room/[id]", params: { id: room.id } });
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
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
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const data = query.trim()
        ? await searchRooms(query.trim())
        : await getRooms();
      setRooms(data);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [query]);

  useFocusEffect(
    useCallback(() => {
      loadRooms();
    }, [loadRooms])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRooms();
  };

  const handleSearch = (text: string) => {
    setQuery(text);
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

      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color={Colors.textTertiary}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or location..."
          placeholderTextColor={Colors.textTertiary}
          value={query}
          onChangeText={handleSearch}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")}>
            <Ionicons name="close-circle" size={20} color={Colors.textTertiary} />
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={rooms}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <RoomCard room={item} />}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 100 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons
                name="home-outline"
                size={56}
                color={Colors.textTertiary}
              />
              <Text style={styles.emptyTitle}>No rooms yet</Text>
              <Text style={styles.emptyText}>
                {query
                  ? "Try a different search term"
                  : "Rooms will appear here when landlords list them"}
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginVertical: 12,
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
  placeholderImage: {
    justifyContent: "center",
    alignItems: "center",
  },
  cardContent: {
    padding: 16,
    gap: 6,
  },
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
  cardLocation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cardLocationText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    flex: 1,
  },
  cardDesc: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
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
});
