import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  userType: "renter" | "landlord" | "admin";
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

export interface Review {
  id: string;
  roomId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

const KEYS = {
  USERS: "roomrental_users",
  ROOMS: "roomrental_rooms",
  BOOKINGS: "roomrental_bookings",
  CURRENT_USER: "roomrental_current_user",
  REVIEWS: "roomrental_reviews",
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

export async function updateUserProfile(
  userId: string,
  updates: { name?: string; email?: string; password?: string }
): Promise<User> {
  const users = await getItems<User>(KEYS.USERS);
  const index = users.findIndex((u) => u.id === userId);
  if (index === -1) throw new Error("User not found");

  if (updates.email) {
    const emailTaken = users.find(
      (u) =>
        u.id !== userId &&
        u.email.toLowerCase() === updates.email!.toLowerCase()
    );
    if (emailTaken) throw new Error("This email is already in use");
    updates.email = updates.email.toLowerCase();
  }

  users[index] = { ...users[index], ...updates };
  await setItems(KEYS.USERS, users);
  await AsyncStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(users[index]));
  return users[index];
}

export async function getAllUsers(): Promise<User[]> {
  return getItems<User>(KEYS.USERS);
}

export async function deleteUser(userId: string): Promise<void> {
  let users = await getItems<User>(KEYS.USERS);
  users = users.filter((u) => u.id !== userId);
  await setItems(KEYS.USERS, users);

  let rooms = await getItems<Room>(KEYS.ROOMS);
  const userRoomIds = rooms.filter((r) => r.landlordId === userId).map((r) => r.id);
  rooms = rooms.filter((r) => r.landlordId !== userId);
  await setItems(KEYS.ROOMS, rooms);

  let bookings = await getItems<Booking>(KEYS.BOOKINGS);
  bookings = bookings.filter(
    (b) => b.renterId !== userId && !userRoomIds.includes(b.roomId)
  );
  await setItems(KEYS.BOOKINGS, bookings);

  let reviews = await getItems<Review>(KEYS.REVIEWS);
  reviews = reviews.filter(
    (r) => r.userId !== userId && !userRoomIds.includes(r.roomId)
  );
  await setItems(KEYS.REVIEWS, reviews);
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
  let reviews = await getItems<Review>(KEYS.REVIEWS);
  reviews = reviews.filter((r) => r.roomId !== id);
  await setItems(KEYS.REVIEWS, reviews);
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

export async function getAllBookings(): Promise<Booking[]> {
  const bookings = await getItems<Booking>(KEYS.BOOKINGS);
  return bookings.sort(
    (a, b) => new Date(b.bookedAt).getTime() - new Date(a.bookedAt).getTime()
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

export async function deleteBooking(bookingId: string): Promise<void> {
  let bookings = await getItems<Booking>(KEYS.BOOKINGS);
  bookings = bookings.filter((b) => b.id !== bookingId);
  await setItems(KEYS.BOOKINGS, bookings);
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

export async function getUniqueLocations(): Promise<string[]> {
  const rooms = await getRooms();
  const locations = new Set(rooms.map((r) => r.location));
  return Array.from(locations).sort();
}

export async function createReview(
  roomId: string,
  userId: string,
  userName: string,
  rating: number,
  comment: string
): Promise<Review> {
  const reviews = await getItems<Review>(KEYS.REVIEWS);
  const existing = reviews.find(
    (r) => r.roomId === roomId && r.userId === userId
  );
  if (existing) throw new Error("You have already reviewed this room");

  const review: Review = {
    id: Crypto.randomUUID(),
    roomId,
    userId,
    userName,
    rating,
    comment,
    createdAt: new Date().toISOString(),
  };
  reviews.push(review);
  await setItems(KEYS.REVIEWS, reviews);
  return review;
}

export async function getReviewsForRoom(roomId: string): Promise<Review[]> {
  const reviews = await getItems<Review>(KEYS.REVIEWS);
  return reviews
    .filter((r) => r.roomId === roomId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export async function getAverageRating(
  roomId: string
): Promise<{ average: number; count: number }> {
  const reviews = await getReviewsForRoom(roomId);
  if (reviews.length === 0) return { average: 0, count: 0 };
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return { average: sum / reviews.length, count: reviews.length };
}

export async function deleteReview(reviewId: string): Promise<void> {
  let reviews = await getItems<Review>(KEYS.REVIEWS);
  reviews = reviews.filter((r) => r.id !== reviewId);
  await setItems(KEYS.REVIEWS, reviews);
}

export async function seedAdminUser(): Promise<void> {
  const users = await getItems<User>(KEYS.USERS);
  const adminExists = users.some((u) => u.userType === "admin");
  if (!adminExists) {
    const admin: User = {
      id: Crypto.randomUUID(),
      name: "Admin",
      email: "admin@roomrental.com",
      password: "admin123",
      userType: "admin",
      createdAt: new Date().toISOString(),
    };
    users.push(admin);
    await setItems(KEYS.USERS, users);
  }
}
