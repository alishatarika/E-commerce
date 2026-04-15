import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { getUser } from "../utils/auth";

export default function Register() {
  const navigate = useNavigate();

  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);


  useEffect(() => {
    const user = getUser();
    if (user) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const {
    register,
    handleSubmit,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ mode: "onChange" });


  const onSubmit = async (data: any) => {
    setServerError("");
    setSuccessMsg("");

    try {
      const response = await fetch("http://localhost:8000/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        if (Array.isArray(result.detail)) {
          setServerError(result.detail.map((e: any) => e.msg).join(", "));
        } else {
          setServerError(result.detail || "Registration failed.");
        }
        return;
      }

      setSuccessMsg("Account created! Redirecting to OTP verification...");

      setTimeout(() => {
        navigate("/verify-otp", {
          state: { email: data.email, password: data.password },
        });
      }, 1500);
    } catch {
      setServerError("Server not reachable. Check your connection.");
    }
  };

  // 🔹 Focus first error field
  const onError = (errors: any) => {
    const fields = ["username", "email", "password", "confirm_password"];
    const firstError = fields.find((field) => errors[field]);
    if (firstError) setFocus(firstError);
  };

  // 🔹 Simple password validation function
  const validatePassword = (value: string) => {
    if (value.length < 6) return "At least 6 characters required.";
    if (!/[A-Z]/.test(value)) return "One uppercase letter required.";
    if (!/[a-z]/.test(value)) return "One lowercase letter required.";
    if (!/\d/.test(value)) return "One number required.";
    if (!/[!@#$%^&*]/.test(value)) return "One special character required.";
    return true;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 py-8">
      <div className="w-full max-w-md bg-white border rounded p-6">

        <h2 className="text-xl font-semibold text-center mb-2 text-gray-800">
          Create Account
        </h2>
        <p className="text-center text-gray-600 text-sm mb-4">
          Join ShopEase and start shopping today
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

        <form onSubmit={handleSubmit(onSubmit, onError)} className="space-y-4">

          {/* Username */}
          <div>
            <label className="block text-sm text-gray-700 mb-1">
              Username
            </label>
            <input
              className={`w-full border p-2 rounded outline-none ${
                errors.username ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="Choose a username"
              {...register("username", {
                required: "Username is required.",
                minLength: {
                  value: 3,
                  message: "At least 3 characters required.",
                },
                pattern: {
                  value: /^[A-Za-z0-9_]+$/,
                  message: "Only letters, numbers, and underscores allowed.",
                },
              })}
            />
            {errors.username && (
              <p className="text-red-500 text-xs mt-1">
                {errors.username.message as string}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm text-gray-700 mb-1">
              Email
            </label>
            <input
              className={`w-full border p-2 rounded outline-none ${
                errors.email ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="Enter your email"
              {...register("email", {
                required: "Email is required.",
                pattern: {
                  value: /^[\w.-]+@[\w.-]+\.\w{2,}$/,
                  message: "Invalid email format.",
                },
              })}
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1">
                {errors.email.message as string}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm text-gray-700 mb-1">
              Password
            </label>
            <div className="flex">
              <input
                type={showPassword ? "text" : "password"}
                className={`w-full border p-2 rounded-l outline-none ${
                  errors.password ? "border-red-500" : "border-gray-300"
                }`}
                placeholder="Create a password"
                {...register("password", {
                  required: "Password is required.",
                  validate: validatePassword,
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="border border-gray-300 px-3 rounded-r bg-gray-50"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && (
              <p className="text-red-500 text-xs mt-1">
                {errors.password.message as string}
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-sm text-gray-700 mb-1">
              Confirm Password
            </label>
            <div className="flex">
              <input
                type={showConfirmPassword ? "text" : "password"}
                className={`w-full border p-2 rounded-l outline-none ${
                  errors.confirm_password
                    ? "border-red-500"
                    : "border-gray-300"
                }`}
                placeholder="Confirm your password"
                {...register("confirm_password", {
                  required: "Please confirm your password.",
                  validate: (value) =>
                    value === watch("password") ||
                    "Passwords do not match.",
                })}
              />
              <button
                type="button"
                onClick={() =>
                  setShowConfirmPassword(!showConfirmPassword)
                }
                className="border border-gray-300 px-3 rounded-r bg-gray-50"
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.confirm_password && (
              <p className="text-red-500 text-xs mt-1">
                {errors.confirm_password.message as string}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
          >
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </button>

          <p className="text-center text-sm text-gray-600">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="text-blue-600 hover:underline"
            >
              Sign In
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}