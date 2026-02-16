# RoomRental

## Overview

RoomRental is a cross-platform mobile application that connects landlords with renters for room rentals. Landlords can list rooms (with title, description, price, location, and images), manage their listings, and handle booking requests. Renters can browse available rooms, book them, and leave reviews. An admin role provides oversight of all users, rooms, and bookings.

The app is built with **Expo (React Native)** for the mobile/web frontend and an **Express.js** backend server. It uses **expo-router** for file-based navigation with tab and stack layouts. Currently, all data persistence on the client side is handled via **AsyncStorage** (local device storage), but the project has Drizzle ORM configured with PostgreSQL for server-side database support.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: Expo SDK 54 with React Native 0.81, targeting Android, iOS, and Web
- **Navigation**: expo-router v6 with file-based routing. The app uses a tab layout (`(tabs)/`) with four tabs: Explore, Bookings, Listings/Saved, and Profile. Auth screens (`(auth)/`) are presented as modals. Room detail, create, and edit screens are stack screens.
- **State Management**: React Context for auth state (`lib/auth-context.tsx`), TanStack React Query for server data fetching (`lib/query-client.ts`), and local component state with `useState`/`useFocusEffect`
- **Fonts**: Plus Jakarta Sans (loaded via `@expo-google-fonts`)
- **UI Components**: Custom components built with React Native primitives, Ionicons for icons, expo-image for optimized image rendering, expo-haptics for tactile feedback on native platforms
- **Styling**: StyleSheet-based styling with a centralized color system (`constants/colors.ts`). Primary color is coral/orange (#E8654A), accent is teal (#1A8B7F)

### Data Layer — Current vs. Planned
- **Current (Client-side)**: All CRUD operations for users, rooms, bookings, and reviews are done through `lib/storage.ts` which uses `@react-native-async-storage/async-storage`. Data is stored as JSON strings on-device. User authentication is simulated locally with password stored in plain text in AsyncStorage.
- **Planned (Server-side)**: Drizzle ORM is configured (`drizzle.config.ts`, `shared/schema.ts`) with PostgreSQL dialect. The schema currently only defines a `users` table with `id`, `username`, and `password`. The server has a `MemStorage` class in `server/storage.ts` as an in-memory implementation. The intent is to migrate to PostgreSQL with Drizzle ORM for proper server-side persistence.

### Backend Architecture
- **Framework**: Express.js v5 running on Node.js
- **Entry Point**: `server/index.ts` — sets up CORS (supporting Replit domains and localhost), JSON body parsing, and static file serving for production builds
- **Routes**: `server/routes.ts` — currently minimal with no API routes defined (placeholder for `/api` prefixed routes)
- **CORS**: Dynamic origin handling based on Replit environment variables (`REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`) plus localhost support for Expo web dev
- **Build**: Server is bundled with esbuild for production (`server:build` script)

### Authentication & Authorization
- **Current**: Local auth via AsyncStorage. Users sign up with name, email, password, and role selection (renter or landlord). An admin user is seeded on app start (`seedAdminUser()`). Auth state is managed through `AuthProvider` context.
- **User Roles**: Three roles — `renter` (browse/book rooms), `landlord` (create/manage room listings, handle bookings), `admin` (manage all users, rooms, bookings via admin panel at `/admin`)
- **Admin seeding**: On app startup, `seedAdminUser()` creates a default admin (admin@roomrental.com / admin123) if none exists
- **Profile editing**: Users can update name, email, and password via `/profile/edit`
- **No server-side auth is implemented yet** — the schema has Drizzle tables ready but no session/token mechanism is wired up

### Key Data Models (Client-side in `lib/storage.ts`)
- **User**: id, name, email, password, userType (renter/landlord/admin), createdAt
- **Room**: id, landlordId, landlordName, title, description, price, location, imageUri, createdAt, updatedAt
- **Booking**: id, roomId, renterId, renterName, bookedAt, status (pending/confirmed/cancelled)
- **Review**: id, roomId, userId, userName, rating, comment, createdAt

### Reviews & Ratings
- Users can leave reviews on rooms they have a confirmed booking for (one review per room per user)
- Star ratings (1-5) with optional text comments
- Average rating and count displayed on room cards in Explore and on room detail pages
- Review modal opens from room detail screen

### App Screens & Routes
- `/(tabs)/index` — Explore/search rooms with filtering
- `/(tabs)/bookings` — View bookings (renter sees their bookings, landlord sees bookings for their rooms)
- `/(tabs)/listings` — Landlord's room listings management
- `/(tabs)/profile` — User profile with menu options
- `/(auth)/login` and `/(auth)/register` — Authentication screens (modal presentation)
- `/room/[id]` — Room detail with booking and review functionality
- `/room/create` — Create new room listing (landlord)
- `/room/edit/[id]` — Edit existing room listing
- `/profile/edit` — Edit user profile
- `/admin/index` — Admin dashboard with tabs for users, rooms, bookings management

### Build & Development
- **Development**: Two processes — `expo:dev` for the Expo/Metro bundler and `server:dev` for the Express server (using tsx)
- **Production**: Static Expo web build (`expo:static:build`) + esbuild server bundle (`server:build`), served by `server:prod`
- **Database migrations**: `db:push` via drizzle-kit push command
- **Replit integration**: Environment variables `REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`, `EXPO_PUBLIC_DOMAIN` are used for URL configuration. The proxy setup allows the Expo web client to communicate with the Express API server.

## External Dependencies

### Core Runtime
- **Expo SDK 54**: Mobile/web app framework
- **React Native 0.81**: Cross-platform UI
- **Express.js 5**: Backend HTTP server
- **Node.js with tsx**: TypeScript execution for development server

### Database
- **PostgreSQL**: Configured via `DATABASE_URL` environment variable (required for drizzle-kit)
- **Drizzle ORM**: SQL query builder and schema management
- **drizzle-zod**: Schema validation with Zod integration
- **pg**: PostgreSQL client driver

### Key Libraries
- **@tanstack/react-query**: Server state management and data fetching
- **@react-native-async-storage/async-storage**: Local device storage (current data persistence)
- **expo-router**: File-based navigation
- **expo-image**: Optimized image component
- **expo-image-picker**: Camera roll access for room images
- **expo-haptics**: Tactile feedback on native platforms
- **expo-secure-store**: Secure credential storage capability
- **expo-crypto**: Cryptographic utilities (used for UUID generation)
- **react-native-reanimated**: Animation library
- **react-native-gesture-handler**: Gesture recognition
- **http-proxy-middleware**: Development proxy for API requests
- **patch-package**: Post-install patching (runs via postinstall script)