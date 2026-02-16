import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
} from "react";
import {
  getCurrentUser,
  logIn,
  logOut,
  signUp,
  updateUserProfile,
  seedAdminUser,
  type User,
} from "@/lib/storage";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    userType: "renter" | "landlord"
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: {
    name?: string;
    email?: string;
    password?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    seedAdminUser().then(() =>
      getCurrentUser()
        .then(setUser)
        .finally(() => setIsLoading(false))
    );
  }, []);

  const login = async (email: string, password: string) => {
    const u = await logIn(email, password);
    setUser(u);
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    userType: "renter" | "landlord"
  ) => {
    const u = await signUp(name, email, password, userType);
    setUser(u);
  };

  const logout = async () => {
    await logOut();
    setUser(null);
  };

  const updateProfile = async (updates: {
    name?: string;
    email?: string;
    password?: string;
  }) => {
    if (!user) throw new Error("Not logged in");
    const updated = await updateUserProfile(user.id, updates);
    setUser(updated);
  };

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, updateProfile }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
