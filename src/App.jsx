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
import ChatPage from "./pages/ChatPage";
import NotesPage from "./pages/NotesPage";
import DashboardPage from "./pages/DashboardPage";
import FeaturesPage from "./pages/FeaturesPage";
import ProfilePage from "./pages/ProfilePage";
import AboutPage from "./pages/AboutPage";
import AuthPage from "./pages/AuthPage";
import SharedNotePage from "./pages/SharedNotePage";
import AdminPage from "./pages/AdminPage";

export default function App() {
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
                    <main className="flex-1">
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