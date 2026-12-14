import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function AuthPage() {
  const { isAuthenticated, login, register, forgotPassword, resetPassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/dashboard";

  const [mode, setMode] = useState("login"); // "login" | "register" | "forgot"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetTokenInput, setResetTokenInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Please enter both email and password.");
      return;
    }
    if (mode === "register") {
      if (name.trim().length < 2) {
        setError("Please enter your name (at least 2 characters).");
        return;
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError("Password must be at least 8 characters and include letters and numbers.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === "register") {
        await register({ name: name.trim(), email: cleanEmail, password });
        showToast("Account created! Welcome to AI Study Buddy.");
      } else {
        await login({ email: cleanEmail, password });
        showToast("Signed in successfully.");
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.message || "Authentication failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await forgotPassword(email.trim());
      if (res?.resetToken) {
        setResetTokenInput(res.resetToken);
        setInfoMsg(`Reset token issued: ${res.resetToken}`);
      } else {
        setInfoMsg(res?.message || "If the email exists, a reset token was generated.");
      }
    } catch (err) {
      setError(err?.message || "Could not request password reset.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteReset = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    if (!resetTokenInput.trim() || !newPasswordInput) {
      setError("Enter both the reset token and your new password.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await resetPassword({
        token: resetTokenInput.trim(),
        newPassword: newPasswordInput,
      });
      setInfoMsg(res?.message || "Password updated. You can sign in now.");
      setMode("login");
      setPassword("");
    } catch (err) {
      setError(err?.message || "Failed to reset password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-6">
        <div className="space-y-1.5">
          <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3 py-1 rounded-full">
            AI Study Buddy Account
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            {mode === "login"
              ? "Welcome Back"
              : mode === "register"
              ? "Create Account"
              : "Reset Password"}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {mode === "login"
              ? "Sign in to access your private notes, conversations, and quizzes."
              : mode === "register"
              ? "Use at least 8 characters with letters and numbers."
              : "Generate a reset token and set a new password."}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-gray-800">
          {["login", "register", "forgot"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError("");
                setInfoMsg("");
              }}
              className={`py-2 rounded-lg text-xs font-semibold transition ${
                mode === tab
                  ? "bg-teal-600 text-white shadow-xs"
                  : "text-gray-700 dark:text-gray-300"
              }`}
            >
              {tab === "login" ? "Login" : tab === "register" ? "Register" : "Forgot"}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-xl text-sm font-medium"
          >
            {error}
          </div>
        )}

        {infoMsg && (
          <div className="bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-300 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium break-all">
            {infoMsg}
          </div>
        )}

        {mode === "forgot" ? (
          <div className="space-y-5">
            <form onSubmit={handleRequestReset} className="space-y-3">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                Account Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              >
                {isSubmitting ? "Generating..." : "Generate Reset Token"}
              </button>
            </form>

            <form onSubmit={handleCompleteReset} className="space-y-3 pt-3 border-t border-gray-200 dark:border-gray-800">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                Reset Token &amp; New Password
              </label>
              <input
                type="text"
                value={resetTokenInput}
                onChange={(e) => setResetTokenInput(e.target.value)}
                placeholder="Paste reset token"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
              />
              <input
                type="password"
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                placeholder="New password (8+ chars, letters & numbers)"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
              >
                Update Password
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Subikshan"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
              >
                Email Address *
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
              >
                Password *
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "8+ chars, letters & numbers" : "Your password"}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition"
            >
              {isSubmitting
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}