import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Login from "../pages/login";
import Register from "../pages/registration";
import OtpValidation from "../pages/otpvalidation";
import ForgotPassword from "../pages/ForgotPassword";
import Shop from "../pages/shop";
import Cart from "../pages/Cart";
import Checkout from "../pages/Checkout";
import Orders from "../pages/Order";
import OrderDetail from "../pages/OrderDetail";
import ProductDetail from "../pages/ProductDetail";
import Profile from "../pages/Profile";
import AdminPanel from "../pages/admin_panel";
import { getToken, getUser } from "../utils/auth";


function ProtectedRoute({ children }: { children: JSX.Element }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

function AdminRoute({ children }: { children: JSX.Element }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  const user = getUser<{ is_admin?: boolean; role?: string }>();
  if (!user?.is_admin && user?.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen">
        <Header />

        <main className="flex-1">
          <Routes>
            {/* Public */}
            <Route path="/"                element={<Shop />} />
            <Route path="/login"           element={<Login />} />
            <Route path="/register"        element={<Register />} />
            <Route path="/verify-otp"      element={<OtpValidation />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/products/:id"    element={<ProductDetail />} />

            {/* Protected */}
            <Route path="/cart"     element={<ProtectedRoute><Cart /></ProtectedRoute>} />
            <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
            <Route path="/orders"   element={<ProtectedRoute><Orders /></ProtectedRoute>} />
            <Route
              path="/orders/my-orders/:orderId"
              element={<ProtectedRoute><OrderDetail /></ProtectedRoute>}
            />
            <Route path="/profile"  element={<ProtectedRoute><Profile /></ProtectedRoute>} />

            {/* Admin */}
            <Route path="/admin"    element={<AdminRoute><AdminPanel /></AdminRoute>} />

            <Route
              path="*"
              element={
                <div className="min-h-screen bg-white-900 flex items-center justify-center">
                  <div className="text-center">
                    <p className="text-6xl text-white mb-4">404</p>
                    <p className="text-gray-400 mb-4">Page not found</p>
                    <a href="/" className="text-blue-400 hover:underline">Go Home</a>
                  </div>
                </div>
              }
            />
          </Routes>
        </main>

        <Footer />
      </div>
    </BrowserRouter>
  );
}