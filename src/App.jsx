import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { PreferencesProvider } from "./context/PreferencesContext";
import { AuthProvider } from "./context/AuthContext";
import { ProfileProvider } from "./context/ProfileContext";
import { ChatProvider } from "./context/ChatContext";
import { ToastProvider } from "./context/ToastContext";
import ErrorBoundary from "./components/ErrorBoundary";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import BackToTop from "./components/BackToTop";
import HomePage from "./pages/HomePage";

const ChatPage = lazy(() => import("./pages/ChatPage"));
const NotesPage = lazy(() => import("./pages/NotesPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const FeaturesPage = lazy(() => import("./pages/FeaturesPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const SharedNotePage = lazy(() => import("./pages/SharedNotePage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
    </div>
  );
}

export default function App() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <AuthProvider>
          <ProfileProvider>
            <ChatProvider>
              <ToastProvider>
                <BrowserRouter>
                  <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors duration-200">
                    <Navbar />
                    {!isOnline && (
                      <div
                        role="status"
                        className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
                      >
                        You are currently offline. Cached pages and local study tools remain available.
                      </div>
                    )}
                    <main className="flex-1">
                      <Suspense fallback={<RouteFallback />}>
                        <Routes>
                          <Route path="/" element={<HomePage />} />
                          <Route path="/auth" element={<AuthPage />} />
                          <Route path="/shared/:shareId" element={<SharedNotePage />} />
                          <Route path="/features" element={<FeaturesPage />} />
                          <Route path="/about" element={<AboutPage />} />
                          <Route
                            path="/chat"
                            element={
                              <ProtectedRoute>
                                <ChatPage />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/notes"
                            element={
                              <ProtectedRoute>
                                <NotesPage />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/dashboard"
                            element={
                              <ProtectedRoute>
                                <DashboardPage />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/profile"
                            element={
                              <ProtectedRoute>
                                <ProfilePage />
                              </ProtectedRoute>
                            }
                          />
                          <Route
                            path="/admin"
                            element={
                              <ProtectedRoute>
                                <AdminPage />
                              </ProtectedRoute>
                            }
                          />
                          <Route path="*" element={<HomePage />} />
                        </Routes>
                      </Suspense>
                    </main>
                    <Footer />
                    <BackToTop />
                  </div>
                </BrowserRouter>
              </ToastProvider>
            </ChatProvider>
          </ProfileProvider>
        </AuthProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}