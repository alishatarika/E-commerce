import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, authHeaders } from '../utils/auth';

const API = "http://localhost:8000";


interface Address {
  id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: boolean;
  full_name?: string;
  phone?: string;
  email?: string;
}

interface CartSummary {
  cart_items: { subtotal: number }[];
}

interface PlacedOrder {
  id: number;
  amount: number;
  order_status: string;
  created_at: string;
  items: { product_name: string; quantity: number; unit_price: number; subtotal: number }[];
  address: { street: string; city: string; country: string } | null;
}

interface PaymentResult {
  id: number;
  payment_method: string;
  amount: number;
  payment_status: string;
}

interface TrackingResult {
  id: number;
  tracking_status: string;
  location: string | null;
  notes: string | null;
  created_at: string;
}

const emptyForm = {
  label: "home",
  street: "",
  city: "",
  state: "",
  zip_code: "",
  country: "India",
  is_default: false,
};

const emptyContact = {
  full_name: "",
  phone: "",
  email: "",
};

function validateZip(zip: string): string {
  if (!zip.trim()) return "Postal code is required.";
  if (!/^\d+$/.test(zip.trim())) return "Postal code must contain numbers only.";
  if (zip.trim().length < 4) return "Postal code must be at least 4 digits.";
  if (zip.trim().length > 10) return "Postal code must be at most 10 digits.";
  return "";
}

function validatePhone(phone: string): string {
  const cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (!cleaned) return "Phone number is required.";
  if (!/^\+?\d{7,15}$/.test(cleaned)) return "Enter a valid phone number (7–15 digits).";
  return "";
}

export default function Checkout() {
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<number | null>(null);
  const [showAddressList, setShowAddressList] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [contact, setContact] = useState(emptyContact);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});

  const [paymentMethod, setPaymentMethod] = useState("cod");

  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  const [orderSuccess, setOrderSuccess] = useState<PlacedOrder | null>(null);
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [trackingResult, setTrackingResult] = useState<TrackingResult[]>([]);
  const [step, setStep] = useState<"checkout" | "success">("checkout");

  useEffect(() => {
    const token = getToken();
    if (!token) { navigate("/login"); return; }

    Promise.all([
      fetch(`${API}/addresses/`, { headers: authHeaders() }).then(r => r.json()),
      fetch(`${API}/cart/`,      { headers: authHeaders() }).then(r => r.json()),
      fetch(`${API}/users/me`,   { headers: authHeaders() }).then(r => r.ok ? r.json() : null),
    ])
      .then(([addrData, cartData, userData]: [any, CartSummary, any]) => {
        const addrs: Address[] = addrData.addresses ?? [];
        setAddresses(addrs);
        const def = addrs.find((a: Address) => a.is_default) ?? addrs[0];
        if (def) {
          setSelectedAddress(def.id);
          // Pre-fill contact from the default address if it has contact info
          if (def.full_name || def.phone || def.email) {
            setContact({
              full_name: def.full_name ?? "",
              phone:     def.phone     ?? "",
              email:     def.email     ?? "",
            });
          }
        }

        const t = (cartData.cart_items ?? []).reduce(
          (sum: number, i: any) => sum + (i.subtotal ?? 0), 0
        );
        setTotal(t);

        // Pre-fill contact from user profile ONLY if address has no contact info
        if (userData && !def?.full_name && !def?.phone) {
          setContact({
            full_name: userData.username    ?? "",
            phone:     userData.phonenumber ?? "",
            email:     userData.email       ?? "",
          });
        }
      })
      .catch(() => setError("Failed to load checkout data."));
  }, []);

  // ── When selected address changes, update contact from that address ─────────
  const handleSelectAddress = (addr: Address) => {
    setSelectedAddress(addr.id);
    setShowAddressList(false);
    // Populate contact from the chosen address if it has saved contact info
    if (addr.full_name || addr.phone || addr.email) {
      setContact({
        full_name: addr.full_name ?? contact.full_name,
        phone:     addr.phone     ?? contact.phone,
        email:     addr.email     ?? contact.email,
      });
    }
  };

  // ── Validate address form ──────────────────────────────────────────────────
  const validateAddressForm = (): boolean => {
    const errs: Record<string, string> = {};
    if (!form.street.trim())  errs.street  = "Street is required.";
    if (!form.city.trim())    errs.city    = "City is required.";
    if (!form.state.trim())   errs.state   = "State is required.";
    if (!form.country.trim()) errs.country = "Country is required.";
    const zipErr = validateZip(form.zip_code);
    if (zipErr) errs.zip_code = zipErr;
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ── Validate contact form ──────────────────────────────────────────────────
  const validateContact = (): boolean => {
    const errs: Record<string, string> = {};
    if (!contact.full_name.trim() || contact.full_name.trim().length < 3)
      errs.full_name = "Full name is required (min 3 characters).";
    const phoneErr = validatePhone(contact.phone);
    if (phoneErr) errs.phone = phoneErr;
    if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email))
      errs.email = "Enter a valid email address.";
    setContactErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAddAddress = async () => {
    setFormError("");
    if (!validateAddressForm()) return;
    if (!validateContact()) {
      setFormError("Please fill in valid contact details above before saving the address.");
      return;
    }

    setFormSaving(true);
    try {
      const payload = {
        ...form,
        zip_code:  form.zip_code.trim(),
        full_name: contact.full_name.trim() || null,
        phone:     contact.phone.trim()     || null,
        email:     contact.email.trim()     || null,
      };

      const res = await fetch(`${API}/addresses/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.detail || "Failed to save address."); return; }

      const updated = await fetch(`${API}/addresses/`, { headers: authHeaders() }).then(r => r.json());
      const addrs: Address[] = updated.addresses ?? [];
      setAddresses(addrs);
      setSelectedAddress(data.address.id);
      setShowAddForm(false);
      setShowAddressList(false);
      setForm(emptyForm);
      setFormErrors({});
    } catch {
      setFormError("Something went wrong. Please try again.");
    } finally {
      setFormSaving(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedAddress) { setError("Please select a delivery address."); return; }
    if (!validateContact()) { setError("Please fix contact details before placing the order."); return; }

    setPlacing(true);
    setError("");

    try {
      await fetch(`${API}/addresses/${selectedAddress}`, {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({
          full_name: contact.full_name.trim() || null,
          phone:     contact.phone.trim()     || null,
          email:     contact.email.trim()     || null,
        }),
      }).catch(() => {/* non-fatal */});
      const orderRes = await fetch(`${API}/orders/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ address_id: selectedAddress }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) { setError(orderData.detail || "Order failed."); setPlacing(false); return; }

      const placedOrder: PlacedOrder = orderData.order;
      const payRes = await fetch(`${API}/payments/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ order_id: placedOrder.id, payment_method: paymentMethod }),
      });
      const payData = await payRes.json();
      const payment: PaymentResult | null = payRes.ok ? payData.payment : null;

      let tracking: TrackingResult[] = [];
      try {
        const trackRes = await fetch(`${API}/tracking/order/${placedOrder.id}`, { headers: authHeaders() });
        if (trackRes.ok) {
          const trackData = await trackRes.json();
          tracking = trackData.tracking ?? [];
        }
      } catch { /* tracking not critical */ }

      setOrderSuccess(placedOrder);
      setPaymentResult(payment);
      setTrackingResult(tracking);
      setStep("success");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  const currentAddress = addresses.find(a => a.id === selectedAddress);
  const shipping = total >= 50 ? 0 : 5.99;
  const cardStyle: React.CSSProperties = {
    background: "#fff", padding: "25px", borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)", marginBottom: "25px",
  };

  const inputStyle = (hasError?: boolean): React.CSSProperties => ({
    width: "100%", padding: "9px 12px",
    border: `1px solid ${hasError ? "#fca5a5" : "#d1d5db"}`,
    borderRadius: "6px", fontSize: "14px", boxSizing: "border-box", outline: "none",
  });

  const labelStyle: React.CSSProperties = {
    fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "4px", display: "block",
  };

  const fieldErr = (msg?: string) =>
    msg ? <p style={{ color: "#dc2626", fontSize: "12px", margin: "4px 0 0" }}>{msg}</p> : null;

  if (step === "success" && orderSuccess) {
    const statusColors: Record<string, { bg: string; color: string }> = {
      pending:   { bg: "#FEF3C7", color: "#92400E" },
      confirmed: { bg: "#DBEAFE", color: "#1E40AF" },
      shipped:   { bg: "#D1FAE5", color: "#065F46" },
      delivered: { bg: "#DCFCE7", color: "#14532D" },
    };
    const sc = statusColors[orderSuccess.order_status] ?? { bg: "#F3F4F6", color: "#374151" };

    return (
      <div style={{ background: "#f3f4f6", minHeight: "100vh", padding: "40px 0" }}>
        <div style={{ maxWidth: "700px", margin: "auto", padding: "0 20px" }}>
          <div style={{
            background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "12px",
            padding: "24px", textAlign: "center", marginBottom: "24px",
          }}>
            <div style={{ fontSize: "48px", marginBottom: "8px" }}>🎉</div>
            <h2 style={{ margin: "0 0 6px", color: "#14532d" }}>Order Placed Successfully!</h2>
            <p style={{ margin: 0, color: "#166534" }}>
              Order <strong>#{orderSuccess.id}</strong> has been confirmed.
            </p>
          </div>
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0 }}>Order #{orderSuccess.id}</h3>
              <span style={{
                padding: "5px 14px", borderRadius: "999px",
                background: sc.bg, color: sc.color, fontWeight: 600, fontSize: "13px",
              }}>
                {orderSuccess.order_status.toUpperCase()}
              </span>
            </div>
            <p style={{ color: "#6b7280", fontSize: "13px", margin: "0 0 16px" }}>
              Placed on {new Date(orderSuccess.created_at).toLocaleString()}
            </p>

            {(orderSuccess.items ?? []).map((item, i) => (
              <div key={i} style={{
                display: "flex", justifyContent: "space-between",
                padding: "8px 0", borderBottom: "1px solid #f1f1f1", fontSize: "14px",
              }}>
                <span>{item.product_name} × {item.quantity}</span>
                <strong>${item.subtotal.toFixed(2)}</strong>
              </div>
            ))}

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "14px", fontWeight: 700, fontSize: "16px" }}>
              <span>Total</span>
              <span style={{ color: "#2563eb" }}>${orderSuccess.amount.toFixed(2)}</span>
            </div>
          </div>

          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 12px" }}>Contact Details</h3>
            <p style={{ margin: "0 0 4px", fontSize: "14px" }}><strong>Name:</strong> {contact.full_name}</p>
            <p style={{ margin: "0 0 4px", fontSize: "14px" }}><strong>Phone:</strong> {contact.phone}</p>
            {contact.email && <p style={{ margin: 0, fontSize: "14px" }}><strong>Email:</strong> {contact.email}</p>}
          </div>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 12px" }}>Payment</h3>
            {paymentResult ? (
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                <div>
                  <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Method</p>
                  <p style={{ margin: 0, fontWeight: 500, textTransform: "capitalize" }}>
                    {paymentResult.payment_method.replace(/_/g, " ")}
                  </p>
                </div>
                <div>
                  <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Amount</p>
                  <p style={{ margin: 0, fontWeight: 500 }}>${paymentResult.amount.toFixed(2)}</p>
                </div>
                <div>
                  <p style={{ margin: "0 0 4px", fontSize: "13px", color: "#6b7280" }}>Status</p>
                  <span style={{
                    padding: "3px 10px", borderRadius: "999px", fontSize: "12px", fontWeight: 600,
                    background: paymentResult.payment_status === "completed" ? "#dcfce7" : "#fef3c7",
                    color:      paymentResult.payment_status === "completed" ? "#14532d" : "#92400e",
                  }}>
                    {paymentResult.payment_status.toUpperCase()}
                  </span>
                </div>
              </div>
            ) : (
              <p style={{ color: "#6b7280", fontSize: "14px", margin: 0 }}>Payment details unavailable.</p>
            )}
          </div>

          {orderSuccess.address && (
            <div style={cardStyle}>
              <h3 style={{ margin: "0 0 10px" }}>Shipping Address</h3>
              <p style={{ margin: 0, color: "#4b5563", fontSize: "14px" }}>
                {orderSuccess.address.street}, {orderSuccess.address.city}, {orderSuccess.address.country}
              </p>
            </div>
          )}
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 12px" }}>Tracking</h3>
            {trackingResult.length === 0 ? (
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{
                  width: "10px", height: "10px", borderRadius: "50%",
                  background: "#fbbf24", flexShrink: 0,
                }} />
                <div>
                  <p style={{ margin: 0, fontWeight: 500, fontSize: "14px" }}>Processing</p>
                  <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6b7280" }}>
                    Your order is being prepared.
                  </p>
                </div>
              </div>
            ) : (
              trackingResult.map((t, i) => (
                <div key={t.id} style={{
                  display: "flex", gap: "12px", alignItems: "flex-start",
                  paddingBottom: i < trackingResult.length - 1 ? "14px" : 0,
                  borderBottom: i < trackingResult.length - 1 ? "1px solid #f1f1f1" : "none",
                  marginBottom: i < trackingResult.length - 1 ? "14px" : 0,
                }}>
                  <div style={{
                    width: "10px", height: "10px", borderRadius: "50%",
                    background: "#22c55e", marginTop: "5px", flexShrink: 0,
                  }} />
                  <div>
                    <p style={{ margin: 0, fontWeight: 500, fontSize: "14px" }}>{t.tracking_status}</p>
                    {t.location && <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6b7280" }}>{t.location}</p>}
                    {t.notes    && <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#9ca3af" }}>{t.notes}</p>}
                    <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#9ca3af" }}>
                      {new Date(t.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
          <div style={{ display: "flex", gap: "12px" }}>
            <button
              onClick={() => navigate(`/orders/my-orders/${orderSuccess.id}`)}
              style={{
                flex: 1, padding: "12px", background: "#2563eb", color: "#fff",
                border: "none", borderRadius: "8px", fontWeight: 500, cursor: "pointer", fontSize: "15px",
              }}
            >
              View Order Details
            </button>
            <button
              onClick={() => navigate("/")}
              style={{
                flex: 1, padding: "12px", background: "#fff", color: "#374151",
                border: "1px solid #d1d5db", borderRadius: "8px", fontWeight: 500, cursor: "pointer", fontSize: "15px",
              }}
            >
              Continue Shopping
            </button>
          </div>

        </div>
      </div>
    );
  }


  return (
    <div style={{ background: "#f3f4f6", minHeight: "100vh", padding: "40px 0" }}>
      <div style={{ maxWidth: "1100px", margin: "auto", padding: "0 20px" }}>
        <h1 style={{ marginBottom: 30 }}>Checkout</h1>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "30px" }}>
          <div>

            <div style={cardStyle}>
              <h3 style={{ margin: "0 0 4px" }}>Contact Details</h3>


              <div style={{ marginBottom: "14px" }}>
                <label style={labelStyle}>Full Name *</label>
                <input
                  style={inputStyle(!!contactErrors.full_name)}
                  placeholder="e.g. Rajan Sharma"
                  value={contact.full_name}
                  onChange={e => setContact({ ...contact, full_name: e.target.value })}
                />
                {fieldErr(contactErrors.full_name)}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={labelStyle}>Phone Number *</label>
                  <input
                    style={inputStyle(!!contactErrors.phone)}
                    placeholder="e.g. +91 98765 43210"
                    value={contact.phone}
                    onChange={e => setContact({ ...contact, phone: e.target.value })}
                  />
                  {fieldErr(contactErrors.phone)}
                </div>
                <div>
                  <label style={labelStyle}>Email (optional)</label>
                  <input
                    style={inputStyle(!!contactErrors.email)}
                    placeholder="e.g. user@email.com"
                    value={contact.email}
                    onChange={e => setContact({ ...contact, email: e.target.value })}
                  />
                  {fieldErr(contactErrors.email)}
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0 }}>Delivery Address</h3>
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  {addresses.length > 0 && !showAddForm && (
                    <button
                      onClick={() => { setShowAddressList(!showAddressList); setFormError(""); }}
                      style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontWeight: 500, fontSize: "14px" }}
                    >
                      {showAddressList ? "Cancel" : "Change"}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setShowAddForm(!showAddForm);
                      setShowAddressList(false);
                      setFormError(""); setFormErrors({});
                      setForm(emptyForm);
                    }}
                    style={{
                      background: showAddForm ? "none" : "#2563eb",
                      color: showAddForm ? "#6b7280" : "#fff",
                      border: "none",
                      padding: showAddForm ? "0" : "7px 14px",
                      borderRadius: "6px", cursor: "pointer", fontWeight: 500, fontSize: "13px",
                    }}
                  >
                    {showAddForm ? "Cancel" : "+ New Address"}
                  </button>
                </div>
              </div>
              {!showAddressList && !showAddForm && currentAddress && (
                <div style={{
                  marginTop: "16px", padding: "14px", background: "#f8faff",
                  border: "1.5px solid #bfdbfe", borderRadius: "8px",
                }}>
                  <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                    <span style={{ fontSize: "11px", background: "#dbeafe", color: "#1d4ed8", padding: "2px 8px", borderRadius: "4px", textTransform: "capitalize" }}>
                      {currentAddress.label}
                    </span>
                    {currentAddress.is_default && (
                      <span style={{ fontSize: "11px", background: "#dcfce7", color: "#15803d", padding: "2px 7px", borderRadius: "4px" }}>
                        Default
                      </span>
                    )}
                  </div>
                  <p style={{ margin: "0 0 4px", fontWeight: 500 }}>{currentAddress.street}</p>
                  <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>
                    {currentAddress.city}, {currentAddress.state} — {currentAddress.zip_code}, {currentAddress.country}
                  </p>
                  {(currentAddress.full_name || currentAddress.phone) && (
                    <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px dashed #dbeafe", fontSize: "13px", color: "#4b5563" }}>
                      {currentAddress.full_name && <p style={{ margin: "0 0 2px" }}> {currentAddress.full_name}</p>}
                      {currentAddress.phone     && <p style={{ margin: "0 0 2px" }}>{currentAddress.phone}</p>}
                      {currentAddress.email     && <p style={{ margin: 0 }}> {currentAddress.email}</p>}
                    </div>
                  )}
                </div>
              )}

              {!currentAddress && !showAddForm && addresses.length === 0 && (
                <p style={{ marginTop: "12px", color: "#9ca3af", fontSize: "14px" }}>
                  No saved addresses. Please add one.
                </p>
              )}

              {/* Address list */}
              {showAddressList && (
                <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                  {addresses.map(addr => (
                    <div
                      key={addr.id}
                      onClick={() => handleSelectAddress(addr)}
                      style={{
                        padding: "14px", borderRadius: "8px", cursor: "pointer",
                        border: selectedAddress === addr.id ? "1.5px solid #2563eb" : "1.5px solid #e5e7eb",
                        background: selectedAddress === addr.id ? "#eff6ff" : "#fff",
                      }}
                    >
                      <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                        <span style={{ fontSize: "11px", background: "#dbeafe", color: "#1d4ed8", padding: "2px 8px", borderRadius: "4px", textTransform: "capitalize" }}>
                          {addr.label}
                        </span>
                        {addr.is_default && (
                          <span style={{ fontSize: "11px", background: "#dcfce7", color: "#15803d", padding: "2px 7px", borderRadius: "4px" }}>
                            Default
                          </span>
                        )}
                      </div>
                      <p style={{ margin: "0 0 2px", fontWeight: 500 }}>{addr.street}</p>
                      <p style={{ margin: 0, fontSize: "13px", color: "#6b7280" }}>
                        {addr.city}, {addr.state} — {addr.zip_code}, {addr.country}
                      </p>
                      {(addr.full_name || addr.phone) && (
                        <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#6b7280" }}>
                          {addr.full_name}{addr.full_name && addr.phone ? " · " : ""}{addr.phone}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add New Address Form */}
              {showAddForm && (
                <div style={{ marginTop: "20px" }}>
                  <p style={{ fontSize: "13px", color: "#6b7280", marginBottom: "14px" }}>
                    Fill in your new address. Contact details from above will be saved with it.
                  </p>

                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>Label</label>
                    <select value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} style={inputStyle()}>
                      <option value="home">Home</option>
                      <option value="work">Work</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div style={{ marginBottom: "14px" }}>
                    <label style={labelStyle}>Street *</label>
                    <input
                      style={inputStyle(!!formErrors.street)}
                      placeholder="e.g. 123 Main Street"
                      value={form.street}
                      onChange={e => setForm({ ...form, street: e.target.value })}
                    />
                    {fieldErr(formErrors.street)}
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                    <div>
                      <label style={labelStyle}>City *</label>
                      <input
                        style={inputStyle(!!formErrors.city)}
                        placeholder="e.g. Ludhiana"
                        value={form.city}
                        onChange={e => setForm({ ...form, city: e.target.value })}
                      />
                      {fieldErr(formErrors.city)}
                    </div>
                    <div>
                      <label style={labelStyle}>State / Province *</label>
                      <input
                        style={inputStyle(!!formErrors.state)}
                        placeholder="e.g. Punjab"
                        value={form.state}
                        onChange={e => setForm({ ...form, state: e.target.value })}
                      />
                      {fieldErr(formErrors.state)}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
                    <div>
                      <label style={labelStyle}>ZIP / Postal Code *</label>
                      <input
                        style={inputStyle(!!formErrors.zip_code)}
                        placeholder="Numbers only, e.g. 141001"
                        value={form.zip_code}
                        inputMode="numeric"
                        onChange={e => {
                          const val = e.target.value.replace(/\D/g, "");
                          setForm({ ...form, zip_code: val });
                          if (formErrors.zip_code) {
                            const err = validateZip(val);
                            setFormErrors(prev => ({ ...prev, zip_code: err }));
                          }
                        }}
                        onBlur={() => {
                          const err = validateZip(form.zip_code);
                          setFormErrors(prev => ({ ...prev, zip_code: err }));
                        }}
                      />
                      {fieldErr(formErrors.zip_code)}
                      <p style={{ fontSize: "11px", color: "#9ca3af", margin: "3px 0 0" }}>
                        Numbers only (4–10 digits)
                      </p>
                    </div>
                    <div>
                      <label style={labelStyle}>Country *</label>
                      <input
                        style={inputStyle(!!formErrors.country)}
                        placeholder="e.g. India"
                        value={form.country}
                        onChange={e => setForm({ ...form, country: e.target.value })}
                      />
                      {fieldErr(formErrors.country)}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                    <input
                      type="checkbox"
                      id="is_default"
                      checked={form.is_default}
                      onChange={e => setForm({ ...form, is_default: e.target.checked })}
                      style={{ cursor: "pointer", width: "16px", height: "16px" }}
                    />
                    <label htmlFor="is_default" style={{ fontSize: "14px", cursor: "pointer", color: "#374151" }}>
                      Set as default address
                    </label>
                  </div>

                  {formError && (
                    <p style={{
                      color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca",
                      borderRadius: "6px", padding: "8px 12px", fontSize: "13px", marginBottom: "12px",
                    }}>{formError}</p>
                  )}

                  <button
                    onClick={handleAddAddress}
                    disabled={formSaving}
                    style={{
                      width: "100%", padding: "10px",
                      background: formSaving ? "#93c5fd" : "#2563eb",
                      color: "#fff", border: "none", borderRadius: "6px",
                      cursor: formSaving ? "not-allowed" : "pointer", fontWeight: 500, fontSize: "15px",
                    }}
                  >
                    {formSaving ? "Saving..." : "Save Address"}
                  </button>
                </div>
              )}
            </div>

            {/* ── 3. Payment Method ──────────────────────────────────────── */}
            <div style={cardStyle}>
              <h3 style={{ margin: "0 0 18px" }}>Payment Method</h3>

              {[
                { value: "cod",           label: " Cash on Delivery",     desc: "Pay when your order arrives" },
                { value: "credit_card",   label: " Credit / Debit Card",  desc: "Visa, Mastercard, Rupay" },
                { value: "upi",           label: " UPI",                   desc: "Google Pay, PhonePe, Paytm" },
                { value: "net_banking",   label: "  Net Banking",           desc: "All major banks supported" },
              ].map(opt => (
                <div
                  key={opt.value}
                  onClick={() => setPaymentMethod(opt.value)}
                  style={{
                    display: "flex", alignItems: "center", gap: "14px",
                    padding: "14px 16px", borderRadius: "8px", cursor: "pointer", marginBottom: "10px",
                    border: paymentMethod === opt.value ? "1.5px solid #2563eb" : "1.5px solid #e5e7eb",
                    background: paymentMethod === opt.value ? "#eff6ff" : "#fff",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{
                    width: "18px", height: "18px", borderRadius: "50%", flexShrink: 0,
                    border: `2px solid ${paymentMethod === opt.value ? "#2563eb" : "#d1d5db"}`,
                    background: paymentMethod === opt.value ? "#2563eb" : "#fff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    {paymentMethod === opt.value && (
                      <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#fff" }} />
                    )}
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 500, fontSize: "14px" }}>{opt.label}</p>
                    <p style={{ margin: 0, fontSize: "12px", color: "#6b7280" }}>{opt.desc}</p>
                  </div>
                </div>
              ))}
            </div>

          </div>

          <div>
            <div style={{
              background: "#fff", padding: "25px", borderRadius: "10px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)", position: "sticky", top: "20px",
            }}>
              <h3 style={{ marginTop: 0 }}>Order Summary</h3>

              <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0", color: "#555" }}>
                <span>Subtotal</span><span>${total.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0", color: "#555" }}>
                <span>Shipping</span>
                <span style={{ color: shipping === 0 ? "#16a34a" : "inherit" }}>
                  {shipping === 0 ? "FREE" : `$${shipping.toFixed(2)}`}
                </span>
              </div>
              {total > 0 && total < 50 && (
                <p style={{ fontSize: "12px", color: "#f59e0b", margin: "4px 0 10px" }}>
                  Add ${(50 - total).toFixed(2)} more for free shipping!
                </p>
              )}

              <hr style={{ borderColor: "#e5e7eb" }} />

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: "18px", marginTop: "12px" }}>
                <span>Total</span>
                <span>${(total + shipping).toFixed(2)}</span>
              </div>

              {/* Payment method badge */}
              <div style={{
                marginTop: "14px", padding: "8px 12px", background: "#f8faff",
                border: "1px solid #dbeafe", borderRadius: "6px", fontSize: "13px", color: "#1e40af",
              }}>
                Paying via: <strong style={{ textTransform: "capitalize" }}>{paymentMethod.replace(/_/g, " ")}</strong>
              </div>

              {error && (
                <p style={{
                  color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca",
                  borderRadius: "6px", padding: "8px 12px", marginTop: "12px", fontSize: "14px",
                }}>{error}</p>
              )}

              <button
                onClick={placeOrder}
                disabled={placing || !selectedAddress}
                style={{
                  marginTop: "20px", width: "100%", padding: "12px",
                  background: placing || !selectedAddress ? "#93c5fd" : "#2563eb",
                  color: "#fff", border: "none", borderRadius: "6px",
                  cursor: placing || !selectedAddress ? "not-allowed" : "pointer",
                  fontWeight: 500, fontSize: "16px", transition: "background 0.15s",
                }}
              >
                {placing ? "Placing Order..." : "Place Order"}
              </button>

              {!selectedAddress && (
                <p style={{ fontSize: "12px", color: "#9ca3af", textAlign: "center", marginTop: "8px" }}>
                  Please add or select a delivery address
                </p>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}