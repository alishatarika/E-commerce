import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
  address: { street: string; city: string; country: string } | null;
}

interface Payment {
  id: number;
  payment_method: string;
  amount: number;
  payment_status: string;
  created_at: string;
}

interface Tracking {
  id: number;
  tracking_status: string;
  location: string | null;
  notes: string | null;
  created_at: string;
}

const statusStyles: Record<string, { bg: string; color: string }> = {
  pending:   { bg: "#FEF3C7", color: "#92400E" },
  confirmed: { bg: "#DBEAFE", color: "#1E40AF" },
  shipped:   { bg: "#D1FAE5", color: "#065F46" },
  delivered: { bg: "#DCFCE7", color: "#14532D" },
  cancelled: { bg: "#FEE2E2", color: "#7F1D1D" },
};

const paymentStatusStyle = (s: string): React.CSSProperties => ({
  padding: "4px 12px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: 600,
  background: s === "completed" ? "#dcfce7" : s === "refunded" ? "#fef3c7" : "#f3f4f6",
  color:      s === "completed" ? "#14532d" : s === "refunded" ? "#92400e" : "#374151",
});

const trackingDotColor = (status: string): string => {
  const s = status.toLowerCase();
  if (s.includes("deliver")) return "#22c55e";
  if (s.includes("ship") || s.includes("transit")) return "#3b82f6";
  if (s.includes("cancel")) return "#ef4444";
  return "#f59e0b";
};

export default function OrderDetails() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const [order,    setOrder]    = useState<Order    | null>(null);
  const [payment,  setPayment]  = useState<Payment  | null>(null);
  const [tracking, setTracking] = useState<Tracking[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!orderId) return;

    const fetchAll = async () => {
      try {
  
        const orderRes = await fetch(`${API}/orders/my-orders/${orderId}`, { headers: authHeaders() });
        if (orderRes.status === 401) { navigate("/login"); return; }
        if (!orderRes.ok) { setLoading(false); return; }
        const orderData: Order = await orderRes.json();
        setOrder(orderData);

        try {
          const payRes = await fetch(`${API}/payments/order/${orderId}`, { headers: authHeaders() });
          if (payRes.ok) setPayment(await payRes.json());
        } catch { /* no payment yet */ }

        try {
          const trackRes = await fetch(`${API}/tracking/order/${orderId}`, { headers: authHeaders() });
          if (trackRes.ok) {
            const trackData = await trackRes.json();
            setTracking(trackData.tracking ?? []);
          }
        } catch { /* no tracking yet */ }

      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [orderId, navigate]);

  const cancelOrder = async () => {
    if (!order || !window.confirm("Cancel this order?")) return;
    setCancelling(true);
    const res = await fetch(`${API}/orders/my-orders/${order.id}/cancel`, {
      method: "POST", headers: authHeaders(),
    });
    if (res.ok) setOrder(prev => prev ? { ...prev, order_status: "cancelled" } : prev);
    setCancelling(false);
  };

  const getStatusStyle = (status: string) =>
    statusStyles[status] || { bg: "#F3F4F6", color: "#374151" };

  // ── Loading ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{
        minHeight: "100vh", background: "#f5f6f8",
        display: "flex", alignItems: "center", justifyContent: "center",
        color: "#6b7280", fontSize: "18px",
      }}>
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div style={{ minHeight: "100vh", background: "#f5f6f8", padding: "40px" }}>
        <button onClick={() => navigate("/orders")}>← Back to Orders</button>
        <p>Order not found.</p>
      </div>
    );
  }

  const statusStyle = getStatusStyle(order.order_status);
  const items = order.items ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#f5f6f8", padding: "40px 20px" }}>
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>

        {/* ── Header ── */}
        <div style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "center", marginBottom: "30px", flexWrap: "wrap", gap: "12px",
        }}>
          <h1 style={{ fontSize: "32px", margin: 0, fontWeight: 700 }}>
            Order #{order.id}
          </h1>
          <div style={{ display: "flex", gap: "10px" }}>
            {order.order_status === "pending" && (
              <button
                onClick={cancelOrder}
                disabled={cancelling}
                style={{
                  padding: "10px 18px", borderRadius: "8px",
                  border: "1px solid #fca5a5", background: "#fff",
                  color: "#dc2626", cursor: "pointer", fontWeight: 500,
                  opacity: cancelling ? 0.6 : 1,
                }}
              >
                {cancelling ? "Cancelling..." : "Cancel Order"}
              </button>
            )}
            <button
              onClick={() => navigate("/orders")}
              style={{
                padding: "10px 18px", borderRadius: "8px",
                border: "1px solid #d1d5db", background: "#fff",
                cursor: "pointer", fontWeight: 500,
              }}
            >
              ← Back to Orders
            </button>
          </div>
        </div>

        {/* ── Order Summary Card ── */}
        <div style={{
          background: "#fff", borderRadius: "16px", padding: "24px",
          marginBottom: "20px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
            <div>
              <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Date</p>
              <h3 style={{ margin: 0 }}>{new Date(order.created_at).toLocaleDateString()}</h3>
            </div>
            <div>
              <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>Total</p>
              <h3 style={{ margin: 0, color: "#2563eb" }}>${order.amount.toFixed(2)}</h3>
            </div>
            <div style={{
              padding: "8px 16px", borderRadius: "999px",
              background: statusStyle.bg, color: statusStyle.color,
              fontWeight: 600, height: "fit-content",
            }}>
              {order.order_status.toUpperCase()}
            </div>
          </div>
        </div>

        {/* ── Items Card ── */}
        <div style={{
          background: "#fff", borderRadius: "16px", padding: "24px",
          marginBottom: "20px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        }}>
          <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Order Items</h2>

          {items.length === 0 && <p style={{ color: "#6b7280" }}>No items found.</p>}

          {items.map((item, i) => (
            <div key={i} style={{
              display: "flex", justifyContent: "space-between",
              padding: "12px 0",
              borderBottom: i < items.length - 1 ? "1px solid #f1f1f1" : "none",
            }}>
              <div>
                <p style={{ margin: 0, fontSize: "16px", fontWeight: 500 }}>{item.product_name}</p>
                <p style={{ margin: "4px 0 0", fontSize: "14px", color: "#6b7280" }}>
                  Qty: {item.quantity} × ${item.unit_price.toFixed(2)}
                </p>
              </div>
              <strong style={{ fontSize: "16px" }}>${item.subtotal.toFixed(2)}</strong>
            </div>
          ))}
        </div>

        {/* ── Shipping Address ── */}
        {order.address && (
          <div style={{
            background: "#fff", borderRadius: "16px", padding: "24px",
            marginBottom: "20px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
          }}>
            <h2 style={{ marginTop: 0 }}>Shipping Address</h2>
            <p style={{ margin: 0, color: "#4b5563", fontSize: "15px" }}>
              {order.address.street}, {order.address.city}, {order.address.country}
            </p>
          </div>
        )}

        {/* ── Payment Card ── */}
        <div style={{
          background: "#fff", borderRadius: "16px", padding: "24px",
          marginBottom: "20px", boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        }}>
          <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Payment</h2>

          {payment ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "24px" }}>
              <div>
                <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Method</p>
                <p style={{ margin: 0, fontWeight: 500, fontSize: "15px", textTransform: "capitalize" }}>
                  {payment.payment_method.replace(/_/g, " ")}
                </p>
              </div>
              <div>
                <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Amount</p>
                <p style={{ margin: 0, fontWeight: 500, fontSize: "15px" }}>
                  ${payment.amount.toFixed(2)}
                </p>
              </div>
              <div>
                <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Status</p>
                <span style={paymentStatusStyle(payment.payment_status)}>
                  {payment.payment_status.toUpperCase()}
                </span>
              </div>
              <div>
                <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Paid on</p>
                <p style={{ margin: 0, fontSize: "14px", color: "#4b5563" }}>
                  {new Date(payment.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          ) : (
            <div style={{
              padding: "14px", background: "#fffbeb", border: "1px solid #fde68a",
              borderRadius: "8px", color: "#92400e", fontSize: "14px",
            }}>
              ⚠️ No payment record found for this order.
            </div>
          )}
        </div>

        {/* ── Tracking Card ── */}
        <div style={{
          background: "#fff", borderRadius: "16px", padding: "24px",
          boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        }}>
          <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Tracking</h2>

          {tracking.length === 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <div style={{
                width: "12px", height: "12px", borderRadius: "50%",
                background: "#fbbf24", flexShrink: 0,
              }} />
              <div>
                <p style={{ margin: 0, fontWeight: 500, fontSize: "15px" }}>Processing</p>
                <p style={{ margin: "3px 0 0", fontSize: "13px", color: "#6b7280" }}>
                  Your order is being prepared.
                </p>
              </div>
            </div>
          ) : (
            <div style={{ position: "relative" }}>
              {/* Vertical line */}
              {tracking.length > 1 && (
                <div style={{
                  position: "absolute", left: "5px", top: "12px",
                  width: "2px", height: `calc(100% - 24px)`,
                  background: "#e5e7eb",
                }} />
              )}

              {tracking.map((t, i) => (
                <div key={t.id} style={{
                  display: "flex", gap: "16px", alignItems: "flex-start",
                  marginBottom: i < tracking.length - 1 ? "20px" : 0,
                  position: "relative",
                }}>
                  <div style={{
                    width: "12px", height: "12px", borderRadius: "50%",
                    background: trackingDotColor(t.tracking_status),
                    flexShrink: 0, marginTop: "4px",
                    border: "2px solid #fff",
                    boxShadow: `0 0 0 2px ${trackingDotColor(t.tracking_status)}`,
                    zIndex: 1,
                  }} />
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: 0, fontWeight: 600, fontSize: "15px" }}>
                      {t.tracking_status}
                    </p>
                    {t.location && (
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "#4b5563" }}>
                       {t.location}
                      </p>
                    )}
                    {t.notes && (
                      <p style={{ margin: "3px 0 0", fontSize: "13px", color: "#6b7280" }}>
                        {t.notes}
                      </p>
                    )}
                    <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#9ca3af" }}>
                      {new Date(t.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}