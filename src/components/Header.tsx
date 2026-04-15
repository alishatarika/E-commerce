import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { getToken, getUser, clearAuth } from "../utils/auth";

export const AUTH_CHANGE_EVENT = "auth:change";

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<{ username: string; is_admin?: boolean; role?: string } | null>(
    getUser<{ username: string; is_admin?: boolean; role?: string }>()
  );

  const loadUser = async () => {
    const token = getToken();

    
    if (!token) {
      setUser(null);
      return;
    }

    const cachedUser = getUser<{ username: string; is_admin?: boolean; role?: string }>();
    if (cachedUser) {
      setUser(cachedUser);
    }

    try {
      const response = await fetch("http://localhost:8000/users/me", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      // If token is valid, update user
      if (response.ok) {
        const data = await response.json();
        setUser(data || null);
      } 
      // If token expired or invalid
      else if (response.status === 401 || response.status === 403) {
        clearAuth();
        setUser(null);
      }
    } catch (error) {
      // If network fails, keep cached user (no crash)
      console.log("Failed to fetch user");
    }
  };

  // 🔹 Run when page changes (after login navigation etc.)
  useEffect(() => {
    loadUser();
  }, [location.pathname]);

  // 🔹 Listen for login/logout events
  useEffect(() => {
    const handleAuthChange = () => {
      loadUser();
    };

    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);

    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    };
  }, []);

  const handleLogout = async () => {
   
    clearAuth();
    setUser(null);

    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));

    try {
      await fetch("http://localhost:8000/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
    } catch {
      // Ignore backend logout error (already logged out locally)
    }

    // Redirect to home page
    navigate("/");
  };

  // 🔹 Active link styling
  const linkStyle = (path: string) => {
    return location.pathname === path
      ? "text-white font-medium"
      : "text-gray-300 hover:text-white transition";
  };

  return (
    <header className="bg-gray-800 text-gray-100 shadow-md sticky top-0 z-40">
      <nav className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
        
        {/* Logo */}
        <Link
          to="/"
          className="font-bold text-xl text-white hover:text-blue-400 transition"
        >
          ShopEase
        </Link>

        <div className="flex items-center gap-6 text-sm">
          <Link to="/" className={linkStyle("/")}>
            Shop
          </Link>

          {/* If user is logged in */}
          {user ? (
            <>
              <Link to="/orders" className={linkStyle("/orders")}>
                Orders
              </Link>

              {(user.is_admin || user.role === "admin") && (
                <Link
                  to="/admin"
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                    location.pathname.startsWith("/admin")
                      ? "bg-indigo-500 text-white"
                      : "bg-indigo-600 text-white hover:bg-indigo-500"
                  }`}
                >
                  Admin Panel
                </Link>
              )}

              <Link to="/cart" className={linkStyle("/cart")}>
                Cart
              </Link>

              <Link to="/profile" className={linkStyle("/profile")}>
                {user.username || "Profile"}
              </Link>

              <button
                onClick={handleLogout}
                className="text-gray-300 hover:text-red-400 transition"
              >
                Logout
              </button>
            </>
          ) : (
            /* If user is NOT logged in */
            <>
              <Link to="/login" className={linkStyle("/login")}>
                Login
              </Link>

              <Link
                to="/register"
                className="text-gray-300 hover:text-blue-400 transition"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Header;