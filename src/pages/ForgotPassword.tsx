import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

type Step = "email" | "otp" | "password";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const emailForm = useForm({ mode: "onTouched" });
  const otpForm = useForm({ mode: "onTouched" });
  const passwordForm = useForm({ mode: "onTouched" });
  const newPassword = passwordForm.watch("new_password", "");

  // ── Step 1: Send OTP ────────────────────────────────────────────────────────
  const onEmailSubmit = async (data: any) => {
    setServerError("");
    setSuccessMsg("");
    try {
      const res = await fetch("http://localhost:8000/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
        credentials: "include",
      });

      const result = await res.json();

      if (!res.ok) {
        setServerError(result.detail || "Failed to send OTP.");
        return;
      }

      setEmail(data.email);
      setSuccessMsg("OTP sent to your email.");
      setStep("otp");
    } catch {
      setServerError("Unable to reach the server. Check your connection.");
    }
  };

  // ── Step 2: Verify OTP ──────────────────────────────────────────────────────
  const onOtpSubmit = async (data: any) => {
    setServerError("");
    setSuccessMsg("");
    try {
      const res = await fetch("http://localhost:8000/verify-forgot-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp: data.otp }),
        credentials: "include",
      });

      const result = await res.json();

      if (!res.ok) {
        setServerError(result.detail || "OTP verification failed.");
        return;
      }

      setSuccessMsg("OTP verified! Set your new password.");
      setStep("password");
    } catch {
      setServerError("Unable to reach the server. Check your connection.");
    }
  };

  // ── Resend OTP (No Timer Now) ───────────────────────────────────────────────
  const handleResend = async () => {
    setServerError("");
    setSuccessMsg("");
    try {
      const res = await fetch("http://localhost:8000/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });

      const result = await res.json();

      if (res.ok) {
        setSuccessMsg("New OTP sent to your email.");
      } else {
        setServerError(result.detail || "Failed to resend OTP.");
      }
    } catch {
      setServerError("Unable to reach the server.");
    }
  };

  // ── Step 3: Reset password ──────────────────────────────────────────────────
  const onPasswordSubmit = async (data: any) => {
    setServerError("");
    setSuccessMsg("");
    try {
      const res = await fetch("http://localhost:8000/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          new_password: data.new_password,
          confirm_password: data.confirm_password,
        }),
        credentials: "include",
      });

      const result = await res.json();

      if (!res.ok) {
        setServerError(result.detail || "Password reset failed.");
        return;
      }

      setSuccessMsg("Password reset successfully! Redirecting to login...");
      setTimeout(() => navigate("/login"), 1500);
    } catch {
      setServerError("Unable to reach the server. Check your connection.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-8">
      <div className="w-full max-w-md bg-white border rounded p-6">

        <h2 className="text-xl font-semibold text-center mb-1 text-gray-800">
          Forgot Password
        </h2>

        <p className="text-center text-gray-500 text-sm mb-5">
          {step === "email" && "Enter your email to receive a reset OTP"}
          {step === "otp" && `Enter the OTP sent to ${email}`}
          {step === "password" && "Create a new password for your account"}
        </p>

        {serverError && (
          <div className="text-red-600 text-sm text-center mb-3">
            {serverError}
          </div>
        )}
        {successMsg && (
          <div className="text-green-600 text-sm text-center mb-3">
            {successMsg}
          </div>
        )}

        {/* ── Step 1: Email ── */}
        {step === "email" && (
          <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1">
                Email Address
              </label>
              <input
                className={`w-full border p-2 rounded outline-none ${
                  emailForm.formState.errors.email
                    ? "border-red-500"
                    : "border-gray-300"
                }`}
                placeholder="Enter your registered email"
                {...emailForm.register("email", {
                  required: "Email is required.",
                  pattern: {
                    value: /^[\w.-]+@[\w.-]+\.\w{2,}$/,
                    message: "Invalid email format.",
                  },
                  onChange: () => setServerError(""),
                })}
              />
              {emailForm.formState.errors.email && (
                <p className="text-red-500 text-xs mt-1">
                  {emailForm.formState.errors.email.message as string}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={emailForm.formState.isSubmitting}
              className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
            >
              {emailForm.formState.isSubmitting ? "Sending OTP..." : "Send OTP"}
            </button>

            <p className="text-center text-sm text-gray-600">
              Remember your password?{" "}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="text-blue-600 hover:underline"
              >
                Sign In
              </button>
            </p>
          </form>
        )}

        {/* ── Step 2: OTP ── */}
        {step === "otp" && (
          <form onSubmit={otpForm.handleSubmit(onOtpSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1">
                Enter OTP
              </label>
              <input
                className={`w-full border p-2 rounded outline-none text-center text-lg tracking-widest ${
                  otpForm.formState.errors.otp
                    ? "border-red-500"
                    : "border-gray-300"
                }`}
                placeholder="------"
                maxLength={6}
                {...otpForm.register("otp", {
                  required: "OTP is required.",
                  minLength: { value: 6, message: "OTP must be 6 digits." },
                  maxLength: { value: 6, message: "OTP must be 6 digits." },
                  pattern: { value: /^\d{6}$/, message: "OTP must be numeric." },
                  onChange: () => setServerError(""),
                })}
              />
              {otpForm.formState.errors.otp && (
                <p className="text-red-500 text-xs mt-1">
                  {otpForm.formState.errors.otp.message as string}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={otpForm.formState.isSubmitting}
              className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
            >
              {otpForm.formState.isSubmitting ? "Verifying..." : "Verify OTP"}
            </button>

            {/* UI kept exactly same */}
            <p className="text-center text-sm text-gray-600">
              Didn't receive it?{" "}
              <button
                type="button"
                onClick={handleResend}
                className="font-medium transition text-blue-600 hover:underline cursor-pointer"
              >
                Resend OTP
              </button>
            </p>
          </form>
        )}

        {/* ── Step 3: New password ── */}
        {step === "password" && (
          <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1">
                New Password
              </label>
              <div className="flex">
                <input
                  type={showPassword ? "text" : "password"}
                  className={`w-full border p-2 rounded-l outline-none ${
                    passwordForm.formState.errors.new_password
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Create a new password"
                  {...passwordForm.register("new_password", {
                    required: "Password is required.",
                    onChange: () => setServerError(""),
                    validate: {
                      minLength: (v) =>
                        v.length >= 6 || "At least 6 characters required.",
                      hasUppercase: (v) =>
                        /[A-Z]/.test(v) || "One uppercase letter required.",
                      hasLowercase: (v) =>
                        /[a-z]/.test(v) || "One lowercase letter required.",
                      hasNumber: (v) =>
                        /\d/.test(v) || "One number required.",
                      hasSpecial: (v) =>
                        /[!@#$%^&*(),.?":{}|<>_\-\[\]=+;/`~\\]/.test(v) ||
                        "One special character required.",
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="border border-gray-300 px-3 rounded-r bg-gray-50 text-sm text-gray-600"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {passwordForm.formState.errors.new_password && (
                <p className="text-red-500 text-xs mt-1">
                  {passwordForm.formState.errors.new_password.message as string}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">
                Confirm Password
              </label>
              <div className="flex">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  className={`w-full border p-2 rounded-l outline-none ${
                    passwordForm.formState.errors.confirm_password
                      ? "border-red-500"
                      : "border-gray-300"
                  }`}
                  placeholder="Confirm your new password"
                  {...passwordForm.register("confirm_password", {
                    required: "Please confirm your password.",
                    validate: (v) =>
                      v === newPassword || "Passwords do not match.",
                    onChange: () => setServerError(""),
                  })}
                />
                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((p) => !p)
                  }
                  className="border border-gray-300 px-3 rounded-r bg-gray-50 text-sm text-gray-600"
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>
              {passwordForm.formState.errors.confirm_password && (
                <p className="text-red-500 text-xs mt-1">
                  {passwordForm.formState.errors.confirm_password.message as string}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
              className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
            >
              {passwordForm.formState.isSubmitting ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}