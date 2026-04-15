import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { authHeaders } from '../utils/auth';

const API = "http://localhost:8000";


interface OrderItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

interface Order {
  id: number;
  amount: number;
  order_status: string;
  created_at: string;
  items: OrderItem[];
  address: {
    street: string;
    city: string;
    country: string;
  } | null;
}

const statusStyles: Record<string, { bg: string; color: string }> = {
  pending:   { bg: "#FEF3C7", color: "#92400E" },
  confirmed: { bg: "#DBEAFE", color: "#1E40AF" },
  shipped:   { bg: "#D1FAE5", color: "#065F46" },
  delivered: { bg: "#DCFCE7", color: "#14532D" },
  cancelled: { bg: "#FEE2E2", color: "#7F1D1D" },
};

export default function Orders() {
  const navigate = useNavigate();
  const location = useLocation();

  const [orders, setOrders]       = useState<Order[]>([]);
  const [loading, setLoading]     = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const [successBanner, setSuccessBanner] = useState(
    (location.state )?.success
      ? `Order #${(location.state )?.orderId} placed successfully!`
      : ""
  );

  useEffect(() => {
    fetch(`${API}/orders/my-orders`, { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data) => {
        setOrders(data.orders ?? []);
        setLoading(false);
      })
      .catch((s) => {
        if (s === 401) navigate("/login");
        setLoading(false);
      });

    if (successBanner) {
      setTimeout(() => setSuccessBanner(""), 4000);
    }
  }, []);

  const cancelOrder = async (orderId: number) => {
    if (!confirm("Cancel this order?")) return;

    setCancellingId(orderId);
    const r = await fetch(`${API}/orders/my-orders/${orderId}/cancel`, {
      method: "POST",
      headers: authHeaders(),
    });

    if (r.ok) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, order_status: "cancelled" } : o
        )
      );
    }

    setCancellingId(null);
  };

  const getStatusStyle = (status: string) =>
    statusStyles[status] || { bg: "#F3F4F6", color: "#374151" };

  return (
    <div style={{ minHeight: "100vh", background: "#f5f6f8", padding: "40px 20px" }}>

      {/* Success Banner */}
      {successBanner && (
        <div style={{
          maxWidth: "900px", margin: "0 auto 20px",
          background: "#dcfce7", color: "#14532d",
          padding: "14px", borderRadius: "10px",
          textAlign: "center", fontWeight: 500,
        }}>
          ✓ {successBanner}
        </div>
      )}

      <div style={{ maxWidth: "900px", margin: "0 auto" }}>

        {/* Header */}
        <div style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "center", marginBottom: "30px",
        }}>
          <h1 style={{ fontSize: "32px", margin: 0, fontWeight: 700 }}>
            My Orders
          </h1>
          <button
            onClick={() => navigate("/")}
            style={{
              padding: "10px 18px", borderRadius: "8px",
              border: "1px solid #d1d5db", background: "#fff",
              cursor: "pointer", fontWeight: 500,
            }}
          >
            Continue Shopping
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div style={{ textAlign: "center", padding: "80px", color: "#6b7280" }}>
            Loading orders...
          </div>
        )}

        {/* Empty State */}
        {!loading && orders.length === 0 && (
          <div style={{
            background: "#fff", padding: "60px",
            borderRadius: "16px", textAlign: "center",
          }}>
            <h2>No orders yet</h2>
            <p style={{ color: "#6b7280" }}>You haven't placed any orders yet.</p>
            <button
              onClick={() => navigate("/shop")}
              style={{
                marginTop: "20px", padding: "12px 26px",
                background: "#111827", color: "#fff",
                border: "none", borderRadius: "10px",
                cursor: "pointer", fontSize: "15px",
              }}
            >
              Start Shopping
            </button>
          </div>
        )}

        {/* Orders List */}
        {!loading && orders.map((order) => {
          const statusStyle = getStatusStyle(order.order_status);
          const items = order.items ?? [];

          return (
            <div
              key={order.id}
              style={{
                background: "#fff", borderRadius: "16px",
                padding: "24px", marginBottom: "20px",
                boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
              }}
            >
              {/* Top Row */}
              <div style={{
                display: "flex", justifyContent: "space-between",
                flexWrap: "wrap", gap: "12px", marginBottom: "16px",
              }}>
                <div>
                  <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Order ID</p>
                  <h3 style={{ margin: 0 }}>#{order.id}</h3>
                </div>

                <div>
                  <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Date</p>
                  <h3 style={{ margin: 0 }}>
                    {new Date(order.created_at).toLocaleDateString()}
                  </h3>
                </div>

                <div>
                  <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Total</p>
                  <h3 style={{ margin: 0, color: "#2563eb" }}>
                    ${order.amount.toFixed(2)}
                  </h3>
                </div>

                {/* Status Badge */}
                <div style={{
                  padding: "6px 14px", borderRadius: "999px",
                  background: statusStyle.bg, color: statusStyle.color,
                  fontWeight: 600, height: "fit-content",
                }}>
                  {order.order_status.toUpperCase()}
                </div>
              </div>

              {/* Items Preview */}
              <div style={{ borderTop: "1px solid #f1f1f1", paddingTop: "14px" }}>
                {items.slice(0, 3).map((item, idx) => (
                  <div key={idx} style={{
                    display: "flex", justifyContent: "space-between",
                    padding: "6px 0", fontSize: "15px",
                  }}>
                    <span>{item.product_name} × {item.quantity}</span>
                    <strong>${item.subtotal.toFixed(2)}</strong>
                  </div>
                ))}

                {items.length > 3 && (
                  <p style={{ marginTop: "8px", color: "#6b7280", fontSize: "13px" }}>
                    +{items.length - 3} more items
                  </p>
                )}
              </div>

              {/* Footer */}
              <div style={{
                display: "flex", justifyContent: "space-between",
                alignItems: "center", marginTop: "18px",
                flexWrap: "wrap", gap: "10px",
              }}>
                {order.address && (
                  <span style={{ fontSize: "14px", color: "#6b7280" }}>
                    {order.address.street}, {order.address.city}
                  </span>
                )}

                <div style={{ display: "flex", gap: "10px" }}>
                  {order.order_status === "pending" && (
                    <button
                      onClick={() => cancelOrder(order.id)}
                      disabled={cancellingId === order.id}
                      style={{
                        background: "none", border: "none",
                        color: "#ef4444", cursor: "pointer", fontWeight: 500,
                      }}
                    >
                      {cancellingId === order.id ? "Cancelling..." : "Cancel"}
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/orders/my-orders/${order.id}`)}
                    style={{
                      padding: "8px 16px", borderRadius: "8px",
                      border: "1px solid #e5e7eb", background: "#fff",
                      cursor: "pointer", fontWeight: 500,
                    }}
                  >
                    View Details →
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}