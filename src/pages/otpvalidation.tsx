import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useLocation } from "react-router-dom";
import { setToken, setUser, AUTH_CHANGE_EVENT } from "../utils/auth";

type OtpFormInputs = {
  otp: string;
};

type LocationState = {
  email?: string;
  password?: string;
};

export default function OtpValidation() {
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as LocationState | null;
  const emailFromState = state?.email || "";
  const passwordFromState = state?.password || "";

  const [serverError, setServerError] = useState<string>("");
  const [successMsg, setSuccessMsg] = useState<string>("");
  const [resending, setResending] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OtpFormInputs>({ mode: "onTouched" });

  const onSubmit = async (data: OtpFormInputs) => {
    setServerError("");
    setSuccessMsg("");

    try {
      const res = await fetch("http://localhost:8000/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailFromState, otp: data.otp }),
        credentials: "include",
      });

      const result = await res.json();

      if (!res.ok) {
        setServerError(result.detail || "OTP verification failed.");
        return;
      }

      // 🔐 Auto-login after successful verification
      try {
        const loginRes = await fetch("http://localhost:8000/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: emailFromState,
            password: passwordFromState,
            remember: false,
          }),
          credentials: "include",
        });

        const loginData = await loginRes.json();

        if (loginRes.ok && loginData.access_token) {
          setToken(loginData.access_token);
          setUser(loginData.user);
          window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
        }
      } catch {
        // Silent fail: user can login manually
      }

      setSuccessMsg("Email verified! Taking you in...");
      setTimeout(() => navigate("/"), 1200);
    } catch {
      setServerError("Unable to reach the server. Check your connection.");
    }
  };

  const handleResend = async () => {
    if (!emailFromState) return;

    setServerError("");
    setSuccessMsg("");
    setResending(true);

    try {
      const res = await fetch("http://localhost:8000/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailFromState }),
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
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-md bg-white border rounded p-6">
        <h2 className="text-xl font-semibold text-center mb-1 text-gray-800">
          Verify Your Email
        </h2>

        <p className="text-center text-gray-500 text-sm mb-5">
          Enter the 6-digit code sent to{" "}
          <span className="font-medium text-gray-700">
            {emailFromState}
          </span>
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-700 mb-1">
              OTP Code
            </label>
            <input
              className={`w-full border p-2 rounded outline-none text-center text-lg tracking-widest ${
                errors.otp ? "border-red-500" : "border-gray-300"
              }`}
              placeholder="------"
              maxLength={6}
              {...register("otp", {
                required: "OTP is required.",
                minLength: { value: 6, message: "OTP must be 6 digits." },
                maxLength: { value: 6, message: "OTP must be 6 digits." },
                pattern: {
                  value: /^\d{6}$/,
                  message: "OTP must contain only numbers.",
                },
                onChange: () => setServerError(""),
              })}
            />
            {errors.otp && (
              <p className="text-red-500 text-xs mt-1">
                {errors.otp.message as string}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition disabled:opacity-50"
          >
            {isSubmitting ? "Verifying..." : "Verify Email"}
          </button>

          <p className="text-center text-sm text-gray-600">
            Didn't receive it?{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className={`font-medium transition ${
                resending
                  ? "text-gray-400 cursor-not-allowed"
                  : "text-blue-600 hover:underline cursor-pointer"
              }`}
            >
              {resending ? "Sending..." : "Resend OTP"}
            </button>
          </p>

          <p className="text-center text-sm text-gray-600">
            Wrong account?{" "}
            <button
              type="button"
              onClick={() => navigate("/register")}
              className="text-blue-600 hover:underline"
            >
              Register again
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}