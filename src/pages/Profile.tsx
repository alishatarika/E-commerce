import { useEffect, useState } from "react";
import { authHeaders } from "../utils/auth";

const API = "http://localhost:8000";

interface User {
  id: number;
  username: string;
  phonenumber?: string;
  email?: string;
  created_at?: string;
}

interface Address {
  id: number;
  label: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  is_default: boolean;
}

type ActiveTab = "profile" | "addresses" | "password";

function validateZip(zip: string): string {
  if (!zip.trim()) return "Postal code is required.";
  if (!/^\d+$/.test(zip.trim())) return "Numbers only.";
  if (zip.trim().length < 4) return "At least 4 digits.";
  if (zip.trim().length > 10) return "At most 10 digits.";
  return "";
}

function validatePassword(pw: string): string[] {
  const e: string[] = [];
  if (pw.length < 8)            e.push("At least 8 characters");
  if (!/[A-Z]/.test(pw))        e.push("One uppercase letter");
  if (!/[0-9]/.test(pw))        e.push("One number");
  if (!/[^A-Za-z0-9]/.test(pw)) e.push("One special character");
  return e;
}

const emptyAddr = {
  label: "home", street: "", city: "",
  state: "", zip_code: "", country: "India", is_default: false,
};

export default function Profile() {
  const [tab, setTab]         = useState<ActiveTab>("profile");
  const [user, setUser]       = useState<User | null>(null);
  const [loadErr, setLoadErr] = useState("");

  const [pForm, setPForm]     = useState({ username: "", phonenumber: "" });
  const [pSaving, setPSaving] = useState(false);
  const [pErr, setPErr]       = useState("");
  const [pOk, setPOk]         = useState("");

  const [pwForm, setPwForm]   = useState({ old_password: "", new_password: "", confirm_new_password: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwErr, setPwErr]     = useState("");
  const [pwOk, setPwOk]       = useState("");
  const [showPw, setShowPw]   = useState({ old: false, new: false, confirm: false });

  const [addrs, setAddrs]           = useState<Address[]>([]);
  const [addrLoading, setAddrLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [aForm, setAForm]           = useState(emptyAddr);
  const [aSaving, setASaving]       = useState(false);
  const [aErr, setAErr]             = useState("");
  const [aOk, setAOk]               = useState("");
  const [aFieldErr, setAFieldErr]   = useState<Record<string, string>>({});
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [settingDefId, setSettingDefId] = useState<number | null>(null);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteLoading, setDeleteLoading]       = useState(false);

  useEffect(() => {
    fetch(`${API}/users/me`, { headers: authHeaders() })
      .then(r => r.json())
      .then((d: User) => {
        setUser(d);
        setPForm({ username: d.username ?? "", phonenumber: d.phonenumber ?? "" });
      })
      .catch(() => setLoadErr("Failed to load profile."));
  }, []);

  useEffect(() => {
    if (tab === "addresses") loadAddresses();
  }, [tab]);

  const loadAddresses = () => {
    setAddrLoading(true);
    fetch(`${API}/addresses/`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => setAddrs(d.addresses ?? []))
      .catch(() => setAErr("Failed to load addresses."))
      .finally(() => setAddrLoading(false));
  };

  const saveProfile = async () => {
    setPErr(""); setPOk("");
    if (!pForm.username.trim()) { setPErr("Username is required."); return; }
    setPSaving(true);
    try {
      const res  = await fetch(`${API}/users/me`, { method: "PUT", headers: authHeaders(), body: JSON.stringify(pForm) });
      const data = await res.json();
      if (!res.ok) { setPErr(data.detail || "Update failed."); return; }
      setUser(prev => prev ? { ...prev, ...pForm } : prev);
      setPOk("Profile updated!");
    } catch { setPErr("Something went wrong."); }
    finally { setPSaving(false); }
  };

  const changePassword = async () => {
    setPwErr(""); setPwOk("");
    if (!pwForm.old_password) { setPwErr("Current password is required."); return; }
    const errs = validatePassword(pwForm.new_password);
    if (errs.length) { setPwErr(errs[0]); return; }
    if (pwForm.new_password !== pwForm.confirm_new_password) { setPwErr("Passwords do not match."); return; }
    setPwSaving(true);
    try {
      const res  = await fetch(`${API}/users/me/change-password`, { method: "POST", headers: authHeaders(), body: JSON.stringify(pwForm) });
      const data = await res.json();
      if (!res.ok) { setPwErr(data.detail || "Failed."); return; }
      setPwOk("Password changed!");
      setPwForm({ old_password: "", new_password: "", confirm_new_password: "" });
    } catch { setPwErr("Something went wrong."); }
    finally { setPwSaving(false); }
  };

  const saveAddress = async () => {
    setAErr(""); setAOk(""); setAFieldErr({});
    const fe: Record<string, string> = {};
    if (!aForm.street.trim())  fe.street  = "Required.";
    if (!aForm.city.trim())    fe.city    = "Required.";
    if (!aForm.state.trim())   fe.state   = "Required.";
    if (!aForm.country.trim()) fe.country = "Required.";
    const ze = validateZip(aForm.zip_code);
    if (ze) fe.zip_code = ze;
    if (Object.keys(fe).length) { setAFieldErr(fe); return; }
    setASaving(true);
    try {
      const res  = await fetch(`${API}/addresses/`, { method: "POST", headers: authHeaders(), body: JSON.stringify(aForm) });
      const data = await res.json();
      if (!res.ok) { setAErr(data.detail || "Failed."); return; }
      setAOk("Address added!"); setShowAddForm(false); setAForm(emptyAddr); loadAddresses();
    } catch { setAErr("Something went wrong."); }
    finally { setASaving(false); }
  };

  const setDefault = async (id: number) => {
    setSettingDefId(id);
    const res = await fetch(`${API}/addresses/${id}/set-default`, { method: "PATCH", headers: authHeaders() });
    if (res.ok) { setAOk("Default updated!"); loadAddresses(); }
    setSettingDefId(null);
  };

  const deleteAddr = async (id: number) => {
    if (!window.confirm("Delete this address?")) return;
    setDeletingId(id);
    const res = await fetch(`${API}/addresses/${id}`, { method: "DELETE", headers: authHeaders() });
    if (res.ok) { setAOk("Address deleted."); loadAddresses(); }
    setDeletingId(null);
  };

  const deleteAccount = async () => {
    setDeleteLoading(true);
    try {
      const res  = await fetch(`${API}/users/me`, { method: "DELETE", headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) { alert(data.detail || "Failed to delete account."); setShowDeleteDialog(false); return; }
      localStorage.removeItem("token");
      window.location.href = "/login";
    } catch { alert("Something went wrong."); setShowDeleteDialog(false); }
    finally { setDeleteLoading(false); }
  };

  const pwChecks = [
    { label: "At least 8 characters",  ok: pwForm.new_password.length >= 8 },
    { label: "One uppercase letter",    ok: /[A-Z]/.test(pwForm.new_password) },
    { label: "One number",              ok: /[0-9]/.test(pwForm.new_password) },
    { label: "One special character",   ok: /[^A-Za-z0-9]/.test(pwForm.new_password) },
  ];

  const inp: React.CSSProperties = {
    width: "100%", padding: "9px 12px", border: "1px solid #e5e7eb",
    borderRadius: "6px", fontSize: "14px", boxSizing: "border-box",
    outline: "none", background: "#fff", color: "#111",
  };
  const lbl: React.CSSProperties = { fontSize: "13px", color: "#555", marginBottom: "5px", display: "block" };
  const row: React.CSSProperties = { marginBottom: "16px" };
  const btn = (bg: string, disabled = false): React.CSSProperties => ({
    padding: "9px 20px", background: disabled ? "#d1d5db" : bg, color: bg === "#fff" ? "#dc2626" : "#fff",
    border: bg === "#fff" ? "1px solid #dc2626" : "none",
    borderRadius: "6px", cursor: disabled ? "not-allowed" : "pointer",
    fontSize: "14px", fontWeight: 500,
  });

  return (
    <div style={{ background: "#f9fafb", minHeight: "100vh", padding: "32px 16px", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: "600px", margin: "0 auto" }}>

        {loadErr && <p style={{ color: "red", marginBottom: "16px" }}>{loadErr}</p>}

        {/* Header */}
        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "20px 24px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#2563eb", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: 700, flexShrink: 0 }}>
            {user?.username?.slice(0, 2).toUpperCase() ?? "?"}
          </div>
          <div>
            <p style={{ margin: 0, fontWeight: 600, fontSize: "15px" }}>{user?.username ?? "Loading..."}</p>
            {user?.email && <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#888" }}>{user.email}</p>}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", overflow: "hidden", marginBottom: "16px" }}>
          {(["profile", "addresses", "password"] as ActiveTab[]).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              flex: 1, padding: "11px 8px", border: "none",
              borderBottom: tab === t ? "2px solid #2563eb" : "2px solid transparent",
              background: "none", cursor: "pointer", fontSize: "13px",
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? "#2563eb" : "#666",
            }}>
              {t === "profile" ? "Personal Info" : t === "addresses" ? "Addresses" : "Password"}
            </button>
          ))}
        </div>

        {/* ── Personal Info ── */}
        {tab === "profile" && (
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "24px" }}>
            <div style={row}>
              <label style={lbl}>Username</label>
              <input style={inp} value={pForm.username} onChange={e => setPForm({ ...pForm, username: e.target.value })} placeholder="Username" />
            </div>
            <div style={row}>
              <label style={lbl}>Phone Number</label>
              <input style={inp} value={pForm.phonenumber} onChange={e => setPForm({ ...pForm, phonenumber: e.target.value })} placeholder="+91 00000 00000" />
            </div>
            {pErr && <p style={{ color: "#dc2626", fontSize: "13px", margin: "0 0 12px" }}>{pErr}</p>}
            {pOk  && <p style={{ color: "#16a34a", fontSize: "13px", margin: "0 0 12px" }}>{pOk}</p>}
            <button onClick={saveProfile} disabled={pSaving} style={{ padding: "9px 20px", background: pSaving ? "#d1d5db" : "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: pSaving ? "not-allowed" : "pointer", fontSize: "14px", fontWeight: 500 }}>
              {pSaving ? "Saving..." : "Save Changes"}
            </button>

            {/* Delete Account */}
            <div style={{ marginTop: "28px", paddingTop: "20px", borderTop: "1px solid #f3f4f6" }}>
              <p style={{ margin: "0 0 10px", fontSize: "13px", color: "#9ca3af" }}>
                Permanently delete your account and all data.
              </p>
              <button onClick={() => setShowDeleteDialog(true)} style={{ padding: "9px 20px", background: "#fff", color: "#dc2626", border: "1px solid #fca5a5", borderRadius: "6px", cursor: "pointer", fontSize: "14px", fontWeight: 500 }}>
                Delete Account
              </button>
            </div>
          </div>
        )}

        {/* ── Addresses ── */}
        {tab === "addresses" && (
          <div>
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "16px 20px", marginBottom: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "14px", color: "#555" }}>{addrs.length} address{addrs.length !== 1 ? "es" : ""}</span>
              <button onClick={() => { setShowAddForm(!showAddForm); setAErr(""); setAOk(""); setAForm(emptyAddr); }}
                style={{ padding: "8px 16px", background: showAddForm ? "#f3f4f6" : "#2563eb", color: showAddForm ? "#444" : "#fff", border: showAddForm ? "1px solid #e5e7eb" : "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: 500 }}>
                {showAddForm ? "Cancel" : "+ Add Address"}
              </button>
            </div>

            {showAddForm && (
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "20px", marginBottom: "12px" }}>
                <div style={row}>
                  <label style={lbl}>Label</label>
                  <select value={aForm.label} onChange={e => setAForm({ ...aForm, label: e.target.value })} style={inp}>
                    <option value="home">Home</option>
                    <option value="work">Work</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div style={row}>
                  <label style={lbl}>Street *</label>
                  <input style={{ ...inp, borderColor: aFieldErr.street ? "#fca5a5" : "#e5e7eb" }} value={aForm.street} onChange={e => setAForm({ ...aForm, street: e.target.value })} placeholder="123 Main St" />
                  {aFieldErr.street && <p style={{ color: "#dc2626", fontSize: "12px", margin: "3px 0 0" }}>{aFieldErr.street}</p>}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                  <div>
                    <label style={lbl}>City *</label>
                    <input style={{ ...inp, borderColor: aFieldErr.city ? "#fca5a5" : "#e5e7eb" }} value={aForm.city} onChange={e => setAForm({ ...aForm, city: e.target.value })} placeholder="City" />
                    {aFieldErr.city && <p style={{ color: "#dc2626", fontSize: "12px", margin: "3px 0 0" }}>{aFieldErr.city}</p>}
                  </div>
                  <div>
                    <label style={lbl}>State *</label>
                    <input style={{ ...inp, borderColor: aFieldErr.state ? "#fca5a5" : "#e5e7eb" }} value={aForm.state} onChange={e => setAForm({ ...aForm, state: e.target.value })} placeholder="State" />
                    {aFieldErr.state && <p style={{ color: "#dc2626", fontSize: "12px", margin: "3px 0 0" }}>{aFieldErr.state}</p>}
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                  <div>
                    <label style={lbl}>ZIP Code *</label>
                    <input style={{ ...inp, borderColor: aFieldErr.zip_code ? "#fca5a5" : "#e5e7eb" }} value={aForm.zip_code} inputMode="numeric"
                      onChange={e => { const v = e.target.value.replace(/\D/g, ""); setAForm({ ...aForm, zip_code: v }); }}
                      onBlur={() => { const e = validateZip(aForm.zip_code); setAFieldErr(p => ({ ...p, zip_code: e })); }}
                      placeholder="141001" />
                    {aFieldErr.zip_code && <p style={{ color: "#dc2626", fontSize: "12px", margin: "3px 0 0" }}>{aFieldErr.zip_code}</p>}
                  </div>
                  <div>
                    <label style={lbl}>Country</label>
                    <input style={inp} value={aForm.country} onChange={e => setAForm({ ...aForm, country: e.target.value })} placeholder="India" />
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                  <input type="checkbox" id="isDef" checked={aForm.is_default} onChange={e => setAForm({ ...aForm, is_default: e.target.checked })} />
                  <label htmlFor="isDef" style={{ fontSize: "13px", color: "#555", cursor: "pointer" }}>Set as default</label>
                </div>
                {aErr && <p style={{ color: "#dc2626", fontSize: "13px", margin: "0 0 10px" }}>{aErr}</p>}
                <button onClick={saveAddress} disabled={aSaving}
                  style={{ padding: "9px 20px", background: aSaving ? "#d1d5db" : "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: aSaving ? "not-allowed" : "pointer", fontSize: "14px", fontWeight: 500 }}>
                  {aSaving ? "Saving..." : "Save Address"}
                </button>
              </div>
            )}

            {!showAddForm && aErr && <p style={{ color: "#dc2626", fontSize: "13px", margin: "0 0 10px" }}>{aErr}</p>}
            {!showAddForm && aOk  && <p style={{ color: "#16a34a", fontSize: "13px", margin: "0 0 10px" }}>{aOk}</p>}

            {addrLoading ? (
              <p style={{ textAlign: "center", color: "#aaa", padding: "24px 0" }}>Loading...</p>
            ) : addrs.length === 0 ? (
              <p style={{ textAlign: "center", color: "#aaa", padding: "32px 0" }}>No addresses saved yet.</p>
            ) : addrs.map(a => (
              <div key={a.id} style={{ background: "#fff", border: `1px solid ${a.is_default ? "#bfdbfe" : "#e5e7eb"}`, borderRadius: "10px", padding: "16px 20px", marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", gap: "6px", marginBottom: "8px" }}>
                      <span style={{ fontSize: "11px", background: "#dbeafe", color: "#1d4ed8", padding: "2px 8px", borderRadius: "4px", textTransform: "capitalize" }}>{a.label}</span>
                      {a.is_default && <span style={{ fontSize: "11px", background: "#dcfce7", color: "#15803d", padding: "2px 8px", borderRadius: "4px" }}>Default</span>}
                    </div>
                    <p style={{ margin: "0 0 2px", fontSize: "14px", fontWeight: 500 }}>{a.street}</p>
                    <p style={{ margin: "0 0 2px", fontSize: "13px", color: "#666" }}>{a.city}, {a.state} — {a.zip_code}</p>
                    <p style={{ margin: 0, fontSize: "13px", color: "#666" }}>{a.country}</p>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "flex-end" }}>
                    {!a.is_default && (
                      <button onClick={() => setDefault(a.id)} disabled={settingDefId === a.id}
                        style={{ padding: "5px 10px", background: "none", border: "1px solid #bfdbfe", color: "#2563eb", borderRadius: "5px", cursor: "pointer", fontSize: "12px" }}>
                        {settingDefId === a.id ? "..." : "Set Default"}
                      </button>
                    )}
                    <button onClick={() => deleteAddr(a.id)} disabled={deletingId === a.id}
                      style={{ padding: "5px 10px", background: "none", border: "1px solid #fca5a5", color: "#dc2626", borderRadius: "5px", cursor: "pointer", fontSize: "12px" }}>
                      {deletingId === a.id ? "..." : "Delete"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Password ── */}
        {tab === "password" && (
          <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: "10px", padding: "24px" }}>
            {(["old_password", "new_password", "confirm_new_password"] as const).map(field => {
              const labels = { old_password: "Current Password", new_password: "New Password", confirm_new_password: "Confirm New Password" };
              const showKey = field === "old_password" ? "old" : field === "new_password" ? "new" : "confirm";
              return (
                <div key={field} style={row}>
                  <label style={lbl}>{labels[field]}</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={showPw[showKey] ? "text" : "password"}
                      style={{ ...inp, paddingRight: "52px" }}
                      value={pwForm[field]}
                      onChange={e => setPwForm({ ...pwForm, [field]: e.target.value })}
                      placeholder={labels[field]}
                    />
                    <button onClick={() => setShowPw(p => ({ ...p, [showKey]: !p[showKey] }))}
                      style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", fontSize: "12px", color: "#888" }}>
                      {showPw[showKey] ? "Hide" : "Show"}
                    </button>
                  </div>
                  {field === "new_password" && pwForm.new_password && (
                    <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "3px" }}>
                      {pwChecks.map(c => (
                        <span key={c.label} style={{ fontSize: "12px", color: c.ok ? "#16a34a" : "#aaa" }}>
                          {c.ok ? "✓" : "○"} {c.label}
                        </span>
                      ))}
                    </div>
                  )}
                  {field === "confirm_new_password" && pwForm.confirm_new_password && pwForm.new_password !== pwForm.confirm_new_password && (
                    <p style={{ fontSize: "12px", color: "#dc2626", margin: "4px 0 0" }}>Passwords do not match.</p>
                  )}
                </div>
              );
            })}
            {pwErr && <p style={{ color: "#dc2626", fontSize: "13px", margin: "0 0 12px" }}>{pwErr}</p>}
            {pwOk  && <p style={{ color: "#16a34a", fontSize: "13px", margin: "0 0 12px" }}>{pwOk}</p>}
            <button onClick={changePassword} disabled={pwSaving}
              style={{ padding: "9px 20px", background: pwSaving ? "#d1d5db" : "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: pwSaving ? "not-allowed" : "pointer", fontSize: "14px", fontWeight: 500 }}>
              {pwSaving ? "Updating..." : "Update Password"}
            </button>
          </div>
        )}

        {/* ── Delete Confirm Dialog ── */}
        {showDeleteDialog && (
          <div
            onClick={e => { if (e.target === e.currentTarget && !deleteLoading) setShowDeleteDialog(false); }}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.25)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999, padding: "16px" }}
          >
            <div style={{ background: "#fff", borderRadius: "10px", padding: "28px 24px", width: "100%", maxWidth: "360px", boxShadow: "0 4px 24px rgba(0,0,0,0.1)" }}>
              <h3 style={{ margin: "0 0 8px", fontSize: "16px", color: "#111", fontWeight: 600 }}>Delete Account</h3>
              <p style={{ margin: "0 0 24px", fontSize: "14px", color: "#6b7280", lineHeight: 1.6 }}>
                Are you sure? This will permanently delete your account and all your data. This cannot be undone.
              </p>
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  onClick={() => setShowDeleteDialog(false)}
                  disabled={deleteLoading}
                  style={{ padding: "9px 18px", background: "#f9fafb", border: "1px solid #e5e7eb", color: "#374151", borderRadius: "6px", cursor: "pointer", fontSize: "14px" }}>
                  Cancel
                </button>
                <button
                  onClick={deleteAccount}
                  disabled={deleteLoading}
                  style={{ padding: "9px 18px", background: deleteLoading ? "#fca5a5" : "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: deleteLoading ? "not-allowed" : "pointer", fontSize: "14px", fontWeight: 500 }}>
                  {deleteLoading ? "Deleting..." : "Yes, Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}