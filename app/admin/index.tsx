import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Alert,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import {
  getAllUsers,
  getRooms,
  getAllBookings,
  deleteUser,
  deleteRoom,
  deleteBooking,
  updateBookingStatus,
  type User,
  type Room,
  type Booking,
} from "@/lib/storage";

type Tab = "users" | "rooms" | "bookings";

function StatCard({ icon, label, value, color }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: number; color: string }) {
  return (
    <View style={[adminStyles.statCard, { borderLeftColor: color }]}>
      <View style={[adminStyles.statIcon, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={adminStyles.statValue}>{value}</Text>
      <Text style={adminStyles.statLabel}>{label}</Text>
    </View>
  );
}

function UserItem({ item, onDelete }: { item: User; onDelete: (id: string) => void }) {
  return (
    <View style={adminStyles.listItem}>
      <View style={[adminStyles.itemAvatar, { backgroundColor: item.userType === "admin" ? Colors.error : item.userType === "landlord" ? Colors.accent : Colors.primary }]}>
        <Ionicons name={item.userType === "admin" ? "shield" : item.userType === "landlord" ? "home" : "person"} size={16} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={adminStyles.itemName}>{item.name}</Text>
        <Text style={adminStyles.itemDetail}>{item.email}</Text>
      </View>
      <View style={[adminStyles.typeBadge, { backgroundColor: item.userType === "admin" ? "#FEE2E2" : item.userType === "landlord" ? Colors.accentLight : Colors.primaryLight }]}>
        <Text style={[adminStyles.typeBadgeText, { color: item.userType === "admin" ? Colors.error : item.userType === "landlord" ? Colors.accent : Colors.primary }]}>
          {item.userType.charAt(0).toUpperCase() + item.userType.slice(1)}
        </Text>
      </View>
      {item.userType !== "admin" && (
        <Pressable onPress={() => onDelete(item.id)} style={adminStyles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color={Colors.error} />
        </Pressable>
      )}
    </View>
  );
}

function RoomItem({ item, onDelete }: { item: Room; onDelete: (id: string) => void }) {
  return (
    <View style={adminStyles.listItem}>
      <View style={[adminStyles.itemAvatar, { backgroundColor: Colors.accent }]}>
        <Ionicons name="business" size={16} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={adminStyles.itemName}>{item.title}</Text>
        <Text style={adminStyles.itemDetail}>{item.location} - ${item.price}/mo</Text>
      </View>
      <Pressable onPress={() => onDelete(item.id)} style={adminStyles.deleteBtn}>
        <Ionicons name="trash-outline" size={18} color={Colors.error} />
      </Pressable>
    </View>
  );
}

function BookingItem({ item, rooms, onDelete, onStatusChange }: { item: Booking; rooms: Room[]; onDelete: (id: string) => void; onStatusChange: (id: string, status: "confirmed" | "cancelled") => void }) {
  const room = rooms.find((r) => r.id === item.roomId);
  return (
    <View style={adminStyles.listItem}>
      <View style={[adminStyles.itemAvatar, { backgroundColor: item.status === "confirmed" ? Colors.success : item.status === "cancelled" ? Colors.error : Colors.warning }]}>
        <Ionicons name="calendar" size={16} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={adminStyles.itemName}>{item.renterName}</Text>
        <Text style={adminStyles.itemDetail}>{room?.title || "Unknown room"}</Text>
      </View>
      <View style={[adminStyles.typeBadge, { backgroundColor: item.status === "confirmed" ? "#D1FAE5" : item.status === "cancelled" ? "#FEE2E2" : "#FEF3C7" }]}>
        <Text style={[adminStyles.typeBadgeText, { color: item.status === "confirmed" ? Colors.success : item.status === "cancelled" ? Colors.error : Colors.warning }]}>
          {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
        </Text>
      </View>
      {item.status === "pending" && (
        <View style={{ flexDirection: "row", gap: 4 }}>
          <Pressable onPress={() => onStatusChange(item.id, "confirmed")} style={adminStyles.actionBtn}>
            <Ionicons name="checkmark" size={16} color={Colors.success} />
          </Pressable>
          <Pressable onPress={() => onStatusChange(item.id, "cancelled")} style={adminStyles.actionBtn}>
            <Ionicons name="close" size={16} color={Colors.error} />
          </Pressable>
        </View>
      )}
      <Pressable onPress={() => onDelete(item.id)} style={adminStyles.deleteBtn}>
        <Ionicons name="trash-outline" size={18} color={Colors.error} />
      </Pressable>
    </View>
  );
}

export default function AdminPanel() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<User[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const loadData = useCallback(async () => {
    try {
      const [u, r, b] = await Promise.all([getAllUsers(), getRooms(), getAllBookings()]);
      setUsers(u);
      setRooms(r);
      setBookings(b);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  if (!user || user.userType !== "admin") {
    return (
      <View style={[adminStyles.container, adminStyles.centered, { paddingTop: insets.top + webTopInset }]}>
        <Ionicons name="shield-outline" size={56} color={Colors.textTertiary} />
        <Text style={adminStyles.emptyTitle}>Access Denied</Text>
        <Text style={adminStyles.emptyText}>Admin access required</Text>
        <Pressable style={adminStyles.backBtn} onPress={() => router.back()}>
          <Text style={adminStyles.backBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const handleDeleteUser = (userId: string) => {
    Alert.alert("Delete User", "This will delete the user and all their data. Continue?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteUser(userId);
          loadData();
        },
      },
    ]);
  };

  const handleDeleteRoom = (roomId: string) => {
    Alert.alert("Delete Room", "This will delete the room and all its bookings. Continue?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteRoom(roomId);
          loadData();
        },
      },
    ]);
  };

  const handleDeleteBooking = (bookingId: string) => {
    Alert.alert("Delete Booking", "Remove this booking?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteBooking(bookingId);
          loadData();
        },
      },
    ]);
  };

  const handleStatusChange = async (bookingId: string, status: "confirmed" | "cancelled") => {
    await updateBookingStatus(bookingId, status);
    loadData();
  };

  const tabs: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: "users", label: "Users", icon: "people-outline" },
    { key: "rooms", label: "Rooms", icon: "business-outline" },
    { key: "bookings", label: "Bookings", icon: "calendar-outline" },
  ];

  return (
    <View style={[adminStyles.container, { paddingTop: insets.top + webTopInset }]}>
      <View style={adminStyles.headerBar}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <Text style={adminStyles.headerTitle}>Admin Panel</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={adminStyles.statsRow}>
        <StatCard icon="people" label="Users" value={users.length} color={Colors.primary} />
        <StatCard icon="business" label="Rooms" value={rooms.length} color={Colors.accent} />
        <StatCard icon="calendar" label="Bookings" value={bookings.length} color={Colors.warning} />
      </View>

      <View style={adminStyles.tabRow}>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            style={[adminStyles.tab, tab === t.key && adminStyles.tabActive]}
            onPress={() => setTab(t.key)}
          >
            <Ionicons name={t.icon} size={18} color={tab === t.key ? Colors.primary : Colors.textTertiary} />
            <Text style={[adminStyles.tabText, tab === t.key && adminStyles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={adminStyles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <>
          {tab === "users" && (
            <FlatList
              data={users}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <UserItem item={item} onDelete={handleDeleteUser} />}
              contentContainerStyle={adminStyles.listContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
              ListEmptyComponent={<Text style={adminStyles.emptyText}>No users found</Text>}
            />
          )}
          {tab === "rooms" && (
            <FlatList
              data={rooms}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <RoomItem item={item} onDelete={handleDeleteRoom} />}
              contentContainerStyle={adminStyles.listContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
              ListEmptyComponent={<Text style={adminStyles.emptyText}>No rooms found</Text>}
            />
          )}
          {tab === "bookings" && (
            <FlatList
              data={bookings}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <BookingItem item={item} rooms={rooms} onDelete={handleDeleteBooking} onStatusChange={handleStatusChange} />}
              contentContainerStyle={adminStyles.listContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
              ListEmptyComponent={<Text style={adminStyles.emptyText}>No bookings found</Text>}
            />
          )}
        </>
      )}
    </View>
  );
}

const adminStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", gap: 12 },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "PlusJakartaSans_700Bold",
    color: Colors.text,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    gap: 6,
    borderLeftWidth: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  statIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  statValue: { fontSize: 22, fontFamily: "PlusJakartaSans_700Bold", color: Colors.text },
  statLabel: { fontSize: 12, fontFamily: "PlusJakartaSans_500Medium", color: Colors.textSecondary },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.surfaceElevated,
    gap: 6,
  },
  tabActive: { backgroundColor: Colors.primaryLight },
  tabText: { fontSize: 13, fontFamily: "PlusJakartaSans_500Medium", color: Colors.textTertiary },
  tabTextActive: { color: Colors.primary, fontFamily: "PlusJakartaSans_600SemiBold" },
  listContent: { paddingHorizontal: 16, gap: 8, paddingBottom: 120 },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    padding: 14,
    borderRadius: 14,
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  itemAvatar: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  itemName: { fontSize: 15, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.text },
  itemDetail: { fontSize: 12, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textTertiary },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  typeBadgeText: { fontSize: 11, fontFamily: "PlusJakartaSans_600SemiBold" },
  deleteBtn: { padding: 6 },
  actionBtn: { padding: 6, backgroundColor: Colors.surfaceElevated, borderRadius: 6 },
  emptyTitle: { fontSize: 20, fontFamily: "PlusJakartaSans_600SemiBold", color: Colors.text },
  emptyText: { fontSize: 14, fontFamily: "PlusJakartaSans_400Regular", color: Colors.textTertiary, textAlign: "center", paddingTop: 20 },
  backBtn: { backgroundColor: Colors.primary, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, marginTop: 8 },
  backBtnText: { color: "#fff", fontSize: 16, fontFamily: "PlusJakartaSans_600SemiBold" },
});
