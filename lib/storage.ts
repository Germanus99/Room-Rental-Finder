import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  userType: "renter" | "landlord";
  createdAt: string;
}

export interface Room {
  id: string;
  landlordId: string;
  landlordName: string;
  title: string;
  description: string;
  price: number;
  location: string;
  imageUri: string;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  roomId: string;
  renterId: string;
  renterName: string;
  bookedAt: string;
  status: "pending" | "confirmed" | "cancelled";
}

const KEYS = {
  USERS: "roomrental_users",
  ROOMS: "roomrental_rooms",
  BOOKINGS: "roomrental_bookings",
  CURRENT_USER: "roomrental_current_user",
};

async function getItems<T>(key: string): Promise<T[]> {
  const data = await AsyncStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

async function setItems<T>(key: string, items: T[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(items));
}

export async function signUp(
  name: string,
  email: string,
  password: string,
  userType: "renter" | "landlord"
): Promise<User> {
  const users = await getItems<User>(KEYS.USERS);
  const existing = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
  if (existing) throw new Error("An account with this email already exists");

  const user: User = {
    id: Crypto.randomUUID(),
    name,
    email: email.toLowerCase(),
    password,
    userType,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await setItems(KEYS.USERS, users);
  await AsyncStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
  return user;
}

export async function logIn(email: string, password: string): Promise<User> {
  const users = await getItems<User>(KEYS.USERS);
  const user = users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password
  );
  if (!user) throw new Error("Invalid email or password");
  await AsyncStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(user));
  return user;
}

export async function logOut(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.CURRENT_USER);
}

export async function getCurrentUser(): Promise<User | null> {
  const data = await AsyncStorage.getItem(KEYS.CURRENT_USER);
  return data ? JSON.parse(data) : null;
}

export async function getRooms(): Promise<Room[]> {
  const rooms = await getItems<Room>(KEYS.ROOMS);
  return rooms.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getRoom(id: string): Promise<Room | undefined> {
  const rooms = await getItems<Room>(KEYS.ROOMS);
  return rooms.find((r) => r.id === id);
}

export async function getRoomsByLandlord(landlordId: string): Promise<Room[]> {
  const rooms = await getItems<Room>(KEYS.ROOMS);
  return rooms
    .filter((r) => r.landlordId === landlordId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export async function createRoom(
  room: Omit<Room, "id" | "createdAt" | "updatedAt">
): Promise<Room> {
  const rooms = await getItems<Room>(KEYS.ROOMS);
  const newRoom: Room = {
    ...room,
    id: Crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  rooms.push(newRoom);
  await setItems(KEYS.ROOMS, rooms);
  return newRoom;
}

export async function updateRoom(
  id: string,
  updates: Partial<Omit<Room, "id" | "landlordId" | "createdAt">>
): Promise<Room> {
  const rooms = await getItems<Room>(KEYS.ROOMS);
  const index = rooms.findIndex((r) => r.id === id);
  if (index === -1) throw new Error("Room not found");
  rooms[index] = { ...rooms[index], ...updates, updatedAt: new Date().toISOString() };
  await setItems(KEYS.ROOMS, rooms);
  return rooms[index];
}

export async function deleteRoom(id: string): Promise<void> {
  let rooms = await getItems<Room>(KEYS.ROOMS);
  rooms = rooms.filter((r) => r.id !== id);
  await setItems(KEYS.ROOMS, rooms);
  let bookings = await getItems<Booking>(KEYS.BOOKINGS);
  bookings = bookings.filter((b) => b.roomId !== id);
  await setItems(KEYS.BOOKINGS, bookings);
}

export async function createBooking(
  roomId: string,
  renterId: string,
  renterName: string
): Promise<Booking> {
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  const existing = bookings.find(
    (b) => b.roomId === roomId && b.renterId === renterId && b.status !== "cancelled"
  );
  if (existing) throw new Error("You already have an active booking for this room");

  const booking: Booking = {
    id: Crypto.randomUUID(),
    roomId,
    renterId,
    renterName,
    bookedAt: new Date().toISOString(),
    status: "pending",
  };
  bookings.push(booking);
  await setItems(KEYS.BOOKINGS, bookings);
  return booking;
}

export async function getBookingsByRenter(renterId: string): Promise<Booking[]> {
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  return bookings
    .filter((b) => b.renterId === renterId)
    .sort(
      (a, b) =>
        new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime()
    );
}

export async function getBookingsForRoom(roomId: string): Promise<Booking[]> {
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  return bookings.filter((b) => b.roomId === roomId);
}

export async function getBookingsForLandlord(
  landlordId: string
): Promise<Booking[]> {
  const rooms = await getRoomsByLandlord(landlordId);
  const roomIds = new Set(rooms.map((r) => r.id));
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  return bookings
    .filter((b) => roomIds.has(b.roomId))
    .sort(
      (a, b) =>
        new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime()
    );
}

export async function updateBookingStatus(
  bookingId: string,
  status: "pending" | "confirmed" | "cancelled"
): Promise<Booking> {
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  const index = bookings.findIndex((b) => b.id === bookingId);
  if (index === -1) throw new Error("Booking not found");
  bookings[index].status = status;
  await setItems(KEYS.BOOKINGS, bookings);
  return bookings[index];
}

export async function searchRooms(
  query: string,
  minPrice?: number,
  maxPrice?: number
): Promise<Room[]> {
  const rooms = await getRooms();
  return rooms.filter((r) => {
    const matchesQuery =
      !query ||
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.location.toLowerCase().includes(query.toLowerCase()) ||
      r.description.toLowerCase().includes(query.toLowerCase());
    const matchesMin = minPrice === undefined || r.price >= minPrice;
    const matchesMax = maxPrice === undefined || r.price <= maxPrice;
    return matchesQuery && matchesMin && matchesMax;
  });
}
