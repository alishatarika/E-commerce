import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { authHeaders, getUser } from "../utils/auth";

const API = "http://localhost:8000";

// ─── Types ────────────────────────────────────────────────────────────────────

interface User {
  id: number; username: string; email: string;
  status: boolean; is_verified: boolean;
}
interface Category {
  id: number; category_name: string;
}
interface Product {
  id: number; product_name: string; price: number;
  quantity: number; status: boolean; description: string;
  images: { id: number; image_url: string }[];
  category: { id: number; category_name: string } | null;
  categories: { id: number; category_name: string }[];
}
interface OrderItem {
  product_name: string; quantity: number; unit_price: number; subtotal: number;
}
interface Order {
  id: number; amount: number; order_status: string;
  created_at: string; items: OrderItem[];
  user?: { username: string; email: string };
  address?: { street: string; city: string; country: string } | null;
}
interface Payment {
  id: number; order_id: number; payment_method: string;
  amount: number; payment_status: string; created_at: string;
}

type Tab = "dashboard" | "users" | "categories" | "products" | "orders" | "payments";

// ─── Shared UI ────────────────────────────────────────────────────────────────

const statusBadgeClass = (s: string) => {
  const map: Record<string, string> = {
    pending:   "bg-yellow-100 text-yellow-800",
    confirmed: "bg-blue-100 text-blue-800",
    shipped:   "bg-purple-100 text-purple-800",
    delivered: "bg-green-100 text-green-800",
    cancelled: "bg-red-100 text-red-800",
    completed: "bg-green-100 text-green-800",
    refunded:  "bg-yellow-100 text-yellow-800",
    failed:    "bg-red-100 text-red-800",
    active:    "bg-green-100 text-green-800",
    inactive:  "bg-red-100 text-red-800",
    verified:  "bg-blue-100 text-blue-800",
  };
  return map[s] ?? "bg-gray-100 text-gray-700";
};

const Badge = ({ label }: { label: string }) => (
  <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold uppercase ${statusBadgeClass(label)}`}>
    {label}
  </span>
);

const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) => (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4" onClick={onClose}>
    <div
      className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6"
      onClick={e => e.stopPropagation()}
    >
      <div className="flex justify-between items-center mb-5">
        <h3 className="text-lg font-bold text-gray-800">{title}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
      </div>
      {children}
    </div>
  </div>
);

const Field = ({ label, children, error }: { label: string; children: React.ReactNode; error?: string }) => (
  <div className="mb-4">
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    {children}
    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
  </div>
);

const inputCls    = "w-full border border-gray-300 rounded-md px-3 py-2 text-sm outline-none focus:border-blue-500 transition";
const inputErrCls = "w-full border border-red-400 rounded-md px-3 py-2 text-sm outline-none focus:border-red-500 transition";

// ─── Dashboard ────────────────────────────────────────────────────────────────

function Dashboard() {
  const [counts, setCounts] = useState<Record<string, number | null>>({
    Users: null, Products: null, Orders: null, Payments: null, Categories: null,
  });

  useEffect(() => {
    const fetchAll = async () => {
      const [ur, pr, or_, par, cr] = await Promise.all([
        fetch(`${API}/users/admin/all`,    { headers: authHeaders() }),
        fetch(`${API}/products/`,          { headers: authHeaders() }),
        fetch(`${API}/orders/admin/all`,   { headers: authHeaders() }),
        fetch(`${API}/payments/admin/all`, { headers: authHeaders() }),
        fetch(`${API}/categories/`,        { headers: authHeaders() }),
      ]);
      if (ur.ok)  { const d = await ur.json();  setCounts(p => ({ ...p, Users:      d.users?.length      ?? 0 })); }
      if (pr.ok)  { const d = await pr.json();  setCounts(p => ({ ...p, Products:   d.products?.length   ?? 0 })); }
      if (or_.ok) { const d = await or_.json(); setCounts(p => ({ ...p, Orders:     d.orders?.length     ?? 0 })); }
      if (par.ok) { const d = await par.json(); setCounts(p => ({ ...p, Payments:   d.payments?.length   ?? 0 })); }
      if (cr.ok)  { const d = await cr.json();  setCounts(p => ({ ...p, Categories: d.categories?.length ?? 0 })); }
    };
    fetchAll();
  }, []);

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-5">Overview</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {Object.entries(counts).map(([label, value]) => (
          <div key={label} className="bg-white rounded-xl shadow-md p-5 text-center">
            <div className="text-2xl font-bold text-blue-600">{value === null ? "–" : value}</div>
            <div className="text-xs text-gray-500 font-medium mt-1">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Users ────────────────────────────────────────────────────────────────────

function UsersTab({ onCount }: { onCount: (n: number) => void }) {
  const [users, setUsers]     = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy]       = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/users/admin/all`, { headers: authHeaders() });
      if (r.ok) { const d = await r.json(); setUsers(d.users ?? []); onCount((d.users ?? []).length); }
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => { load(); }, [load]);

  // ✅ try/finally ensures busy always resets and buttons never disappear
  const activate = async (u: User) => {
    if (!confirm(`Activate "${u.username}"?`)) return;
    setBusy(u.id);
    try {
      await fetch(`${API}/users/admin/${u.id}/activate`, { method: "PUT", headers: authHeaders() });
    } finally {
      setBusy(null);
      load();
    }
  };

  const deactivate = async (u: User) => {
    if (!confirm(`Deactivate "${u.username}"?`)) return;
    setBusy(u.id);
    try {
      await fetch(`${API}/users/admin/${u.id}/deactivate`, { method: "PUT", headers: authHeaders() });
    } finally {
      setBusy(null);
      load();
    }
  };

  const deleteUser = async (u: User) => {
    if (!confirm(`Permanently delete "${u.username}"? This cannot be undone.`)) return;
    setBusy(u.id);
    try {
      await fetch(`${API}/users/admin/${u.id}`, { method: "DELETE", headers: authHeaders() });
    } finally {
      setBusy(null);
      load();
    }
  };

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-800 mb-5">
        Users <span className="text-gray-400 font-normal text-base">({users.length})</span>
      </h2>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {["ID", "Username", "Email", "Status", "Verified", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr key={u.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <td className="px-4 py-3 text-gray-400">#{u.id}</td>
                  <td className="px-4 py-3 font-semibold text-gray-800">{u.username}</td>
                  <td className="px-4 py-3 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3"><Badge label={u.status ? "active" : "inactive"} /></td>
                  <td className="px-4 py-3"><Badge label={u.is_verified ? "verified" : "pending"} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">

                      {/* Activate — only shown when user is inactive */}
                      {!u.status && (
                        <button
                          disabled={busy === u.id}
                          onClick={() => activate(u)}
                          className="px-3 py-1 rounded text-xs font-semibold border border-green-200 text-green-600 hover:bg-green-50 transition disabled:opacity-50"
                        >
                          {busy === u.id ? "…" : "Activate"}
                        </button>
                      )}

                      {/* Deactivate — only shown when user is active */}
                      {u.status && (
                        <button
                          disabled={busy === u.id}
                          onClick={() => deactivate(u)}
                          className="px-3 py-1 rounded text-xs font-semibold border border-yellow-200 text-yellow-600 hover:bg-yellow-50 transition disabled:opacity-50"
                        >
                          {busy === u.id ? "…" : "Deactivate"}
                        </button>
                      )}

                      {/* Delete — always visible */}
                      <button
                        disabled={busy === u.id}
                        onClick={() => deleteUser(u)}
                        className="px-3 py-1 rounded text-xs font-semibold border border-red-200 text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                      >
                        {busy === u.id ? "…" : "Delete"}
                      </button>

                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && <p className="text-center text-gray-400 py-10 text-sm">No users found.</p>}
        </div>
      )}
    </div>
  );
}

// ─── Categories ───────────────────────────────────────────────────────────────

function CategoriesTab({ onCount }: { onCount: (n: number) => void }) {
  const [cats, setCats]       = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<"add" | "edit" | null>(null);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName]       = useState("");
  const [nameErr, setNameErr] = useState("");
  const [saving, setSaving]   = useState(false);
  const [busy, setBusy]       = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/categories/`, { headers: authHeaders() });
      if (r.ok) { const d = await r.json(); setCats(d.categories ?? []); onCount((d.categories ?? []).length); }
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => { load(); }, [load]);

  const openAdd  = () => { setName(""); setNameErr(""); setModal("add"); };
  const openEdit = (c: Category) => { setEditing(c); setName(c.category_name); setNameErr(""); setModal("edit"); };

  const validate = () => {
    if (!name.trim())             { setNameErr("Category name is required");     return false; }
    if (name.trim().length < 2)   { setNameErr("Must be at least 2 characters"); return false; }
    if (name.trim().length > 150) { setNameErr("Cannot exceed 150 characters");  return false; }
    return true;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body    = JSON.stringify({ category_name: name.trim() });
      const headers = authHeaders();
      if (modal === "add") {
        await fetch(`${API}/categories/`, { method: "POST", headers, body });
      } else if (editing) {
        await fetch(`${API}/categories/${editing.id}`, { method: "PUT", headers, body });
      }
      setModal(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Delete this category? Products using it may be affected.")) return;
    setBusy(id);
    try {
      await fetch(`${API}/categories/${id}`, { method: "DELETE", headers: authHeaders() });
      load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-xl font-bold text-gray-800">
          Categories <span className="text-gray-400 font-normal text-base">({cats.length})</span>
        </h2>
        <button onClick={openAdd} className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition">
          + Add Category
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {cats.map(c => (
            <div key={c.id} className="bg-white rounded-xl shadow-md p-5">
              <div className="flex justify-between items-center mb-3">
                <p className="font-semibold text-gray-800">{c.category_name}</p>
                <span className="text-xs text-gray-300">#{c.id}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => openEdit(c)}
                  className="flex-1 py-1.5 text-xs font-semibold rounded border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
                >
                  Edit
                </button>
                <button
                  onClick={() => del(c.id)}
                  disabled={busy === c.id}
                  className="flex-1 py-1.5 text-xs font-semibold rounded border border-red-100 text-red-500 hover:bg-red-50 transition disabled:opacity-50"
                >
                  {busy === c.id ? "…" : "Delete"}
                </button>
              </div>
            </div>
          ))}
          {cats.length === 0 && <p className="text-gray-400 text-sm">No categories yet.</p>}
        </div>
      )}

      {modal && (
        <Modal title={modal === "add" ? "Add Category" : "Edit Category"} onClose={() => setModal(null)}>
          <Field label="Category Name *" error={nameErr}>
            <input
              className={nameErr ? inputErrCls : inputCls}
              placeholder="e.g. Electronics"
              value={name}
              onChange={e => { setName(e.target.value); setNameErr(""); }}
            />
          </Field>
          <div className="flex gap-3 mt-2">
            <button
              onClick={save}
              disabled={saving}
              className="flex-1 bg-blue-600 text-white py-2 rounded-md text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => setModal(null)}
              className="flex-1 border border-gray-300 text-gray-600 py-2 rounded-md text-sm font-semibold hover:bg-gray-50 transition"
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─── Products ─────────────────────────────────────────────────────────────────

interface ProductForm {
  product_name: string;
  price:        string;
  quantity:     string;
  description:  string;
  category_id:  number;
}

interface ProductFormErrors {
  product_name?: string;
  price?:        string;
  quantity?:     string;
  category_id?:  string;
}

const EMPTY_FORM: ProductForm = {
  product_name: "",
  price:        "",
  quantity:     "",
  description:  "",
  category_id:  0,
};

function ProductsTab({ onCount }: { onCount: (n: number) => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [allCats, setAllCats]   = useState<Category[]>([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState<"add" | "edit" | "images" | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [form, setForm]         = useState<ProductForm>(EMPTY_FORM);
  const [errors, setErrors]     = useState<ProductFormErrors>({});
  const [imgUrl, setImgUrl]     = useState("");
  const [imgErr, setImgErr]     = useState("");
  const [saving, setSaving]     = useState(false);
  const [busy, setBusy]         = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pr, cr] = await Promise.all([
        fetch(`${API}/products/`,   { headers: authHeaders() }),
        fetch(`${API}/categories/`, { headers: authHeaders() }),
      ]);
      if (pr.ok) { const d = await pr.json(); setProducts(d.products ?? []); onCount((d.products ?? []).length); }
      if (cr.ok) { const d = await cr.json(); setAllCats(d.categories ?? []); }
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(EMPTY_FORM); setErrors({}); setModal("add"); };

  const openEdit = (p: Product) => {
    setSelected(p);
    setForm({
      product_name: p.product_name,
      price:        String(p.price),
      quantity:     String(p.quantity),
      description:  p.description ?? "",
      category_id:  p.category?.id ?? 0,
    });
    setErrors({});
    setModal("edit");
  };

  const openImages = (p: Product) => {
    setSelected(p);
    setImgUrl("");
    setImgErr("");
    setModal("images");
  };

  const validate = (): boolean => {
    const errs: ProductFormErrors = {};
    const name = form.product_name.trim();
    if (!name)                errs.product_name = "Product name is required";
    else if (name.length < 2)   errs.product_name = "Must be at least 2 characters";
    else if (name.length > 150) errs.product_name = "Cannot exceed 150 characters";

    const price = parseFloat(form.price);
    if (!form.price.trim())     errs.price = "Price is required";
    else if (isNaN(price))      errs.price = "Price must be a number";
    else if (price <= 0)        errs.price = "Price must be greater than 0";
    else if (price > 1_000_000) errs.price = "Price is unrealistically high";

    const qty = parseInt(form.quantity);
    if (form.quantity === "")   errs.quantity = "Quantity is required";
    else if (isNaN(qty))        errs.quantity = "Quantity must be a number";
    else if (qty < 0)           errs.quantity = "Quantity cannot be negative";

    if (!form.category_id || form.category_id === 0)
      errs.category_id = "Please select a category";

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body = JSON.stringify({
        product_name: form.product_name.trim(),
        price:        parseFloat(form.price),
        quantity:     parseInt(form.quantity),
        description:  form.description.trim() || null,
        category_id:  form.category_id,
      });
      if (modal === "add") {
        await fetch(`${API}/products/`, { method: "POST", headers: authHeaders(), body });
      } else if (selected) {
        await fetch(`${API}/products/${selected.id}`, { method: "PUT", headers: authHeaders(), body });
      }
      setModal(null);
      load();
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Delete this product?")) return;
    setBusy(id);
    try {
      await fetch(`${API}/products/${id}`, { method: "DELETE", headers: authHeaders() });
      load();
    } finally {
      setBusy(null);
    }
  };

  const addImage = async () => {
    const url = imgUrl.trim();
    if (!url) { setImgErr("Image URL is required"); return; }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      setImgErr("URL must start with http:// or https://");
      return;
    }
    if (!selected) return;
    setSaving(true);
    try {
      await fetch(`${API}/products/${selected.id}/images`, {
        method:  "POST",
        headers: authHeaders(),
        body:    JSON.stringify({ product_id: selected.id, image_url: url }),
      });
      setImgUrl("");
      setImgErr("");
      const r = await fetch(`${API}/products/${selected.id}`, { headers: authHeaders() });
      if (r.ok) setSelected(await r.json());
      load();
    } finally {
      setSaving(false);
    }
  };

  const delImage = async (imgId: number) => {
    try {
      await fetch(`${API}/products/images/${imgId}`, { method: "DELETE", headers: authHeaders() });
      setSelected(prev => prev ? { ...prev, images: prev.images.filter(i => i.id !== imgId) } : prev);
      load();
    } catch {
      // silently ignore
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-xl font-bold text-gray-800">
          Products <span className="text-gray-400 font-normal text-base">({products.length})</span>
        </h2>
        <button onClick={openAdd} className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition">
          + Add Product
        </button>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {["Image", "Name", "Price", "Stock", "Category", "Actions"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.map((p, i) => (
                <tr key={p.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <td className="px-4 py-3">
                    <img
                      src={p.images?.[0]?.image_url || "https://via.placeholder.com/48?text=?"}
                      alt=""
                      className="w-12 h-12 object-cover rounded-lg bg-gray-100"
                      onError={e => { (e.target as HTMLImageElement).src = "https://via.placeholder.com/48?text=?"; }}
                    />
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800 max-w-[180px]">
                    <span className="block truncate">{p.product_name}</span>
                  </td>
                  <td className="px-4 py-3 font-bold text-blue-600">${p.price.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <Badge label={p.quantity === 0 ? "out of stock" : `${p.quantity} left`} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {p.category?.category_name ?? p.categories?.[0]?.category_name ?? "–"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openImages(p)} className="px-2 py-1 text-xs rounded border border-gray-200 text-gray-600 hover:bg-gray-50 transition">Images</button>
                      <button onClick={() => openEdit(p)}   className="px-2 py-1 text-xs rounded border border-blue-100 text-blue-600 hover:bg-blue-50 transition">Edit</button>
                      <button
                        onClick={() => del(p.id)}
                        disabled={busy === p.id}
                        className="px-2 py-1 text-xs rounded border border-red-100 text-red-500 hover:bg-red-50 transition disabled:opacity-50"
                      >
                        {busy === p.id ? "…" : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {products.length === 0 && <p className="text-center text-gray-400 py-10 text-sm">No products found.</p>}
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {(modal === "add" || modal === "edit") && (
        <Modal title={modal === "add" ? "Add Product" : "Edit Product"} onClose={() => setModal(null)}>
          <Field label="Product Name *" error={errors.product_name}>
            <input
              className={errors.product_name ? inputErrCls : inputCls}
              placeholder="e.g. iPhone 15 Pro"
              value={form.product_name}
              onChange={e => { setForm(f => ({ ...f, product_name: e.target.value })); setErrors(err => ({ ...err, product_name: "" })); }}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Price ($) *" error={errors.price}>
              <input
                className={errors.price ? inputErrCls : inputCls}
                type="number" min="0" step="0.01" placeholder="0.00"
                value={form.price}
                onChange={e => { setForm(f => ({ ...f, price: e.target.value })); setErrors(err => ({ ...err, price: "" })); }}
              />
            </Field>
            <Field label="Stock Qty *" error={errors.quantity}>
              <input
                className={errors.quantity ? inputErrCls : inputCls}
                type="number" min="0" placeholder="0"
                value={form.quantity}
                onChange={e => { setForm(f => ({ ...f, quantity: e.target.value })); setErrors(err => ({ ...err, quantity: "" })); }}
              />
            </Field>
          </div>

          <Field label="Description">
            <textarea
              className={`${inputCls} min-h-[72px] resize-y`}
              placeholder="Optional product description"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </Field>

          <Field label="Category *" error={errors.category_id}>
            <div className="flex flex-wrap gap-2 mt-1">
              {allCats.length === 0 && (
                <p className="text-xs text-gray-400">No categories found. Add one first.</p>
              )}
              {allCats.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { setForm(f => ({ ...f, category_id: c.id })); setErrors(err => ({ ...err, category_id: "" })); }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    form.category_id === c.id
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {c.category_name}
                </button>
              ))}
            </div>
          </Field>

          <div className="flex gap-3 mt-2">
            <button
              onClick={save}
              disabled={saving}
              className="flex-1 bg-blue-600 text-white py-2 rounded-md text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {saving ? "Saving…" : modal === "add" ? "Create Product" : "Save Changes"}
            </button>
            <button
              onClick={() => setModal(null)}
              className="flex-1 border border-gray-300 text-gray-600 py-2 rounded-md text-sm font-semibold hover:bg-gray-50 transition"
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}

      {/* ── Images Modal ── */}
      {modal === "images" && selected && (
        <Modal title={`Images — ${selected.product_name}`} onClose={() => setModal(null)}>
          <div className="flex flex-wrap gap-3 mb-4">
            {selected.images.map(img => (
              <div key={img.id} className="relative">
                <img
                  src={img.image_url}
                  alt=""
                  className="w-20 h-20 object-cover rounded-lg bg-gray-100"
                  onError={e => { (e.target as HTMLImageElement).src = "https://via.placeholder.com/80?text=?"; }}
                />
                <button
                  onClick={() => delImage(img.id)}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center leading-none hover:bg-red-600"
                >
                  ×
                </button>
              </div>
            ))}
            {selected.images.length === 0 && <p className="text-gray-400 text-sm w-full">No images yet.</p>}
          </div>

          <Field label="Image URL" error={imgErr}>
            <div className="flex gap-2">
              <input
                className={`${imgErr ? inputErrCls : inputCls} flex-1`}
                placeholder="https://example.com/image.jpg"
                value={imgUrl}
                onChange={e => { setImgUrl(e.target.value); setImgErr(""); }}
              />
              <button
                onClick={addImage}
                disabled={saving}
                className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition disabled:opacity-50"
              >
                {saving ? "…" : "Add"}
              </button>
            </div>
          </Field>
        </Modal>
      )}
    </div>
  );
}

// ─── Orders ───────────────────────────────────────────────────────────────────

function OrdersTab({ onCount }: { onCount: (n: number) => void }) {
  const [orders, setOrders]             = useState<Order[]>([]);
  const [loading, setLoading]           = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [expanded, setExpanded]         = useState<number | null>(null);
  const [busy, setBusy]                 = useState<number | null>(null);

  const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/orders/admin/all`, { headers: authHeaders() });
      if (r.ok) { const d = await r.json(); setOrders(d.orders ?? []); onCount((d.orders ?? []).length); }
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: number, order_status: string) => {
    setBusy(id);
    try {
      await fetch(`${API}/orders/admin/${id}/status`, {
        method:  "PUT",
        headers: authHeaders(),
        body:    JSON.stringify({ order_status }),
      });
      load();
    } finally {
      setBusy(null);
    }
  };

  const filtered = filterStatus === "all" ? orders : orders.filter(o => o.order_status === filterStatus);

  return (
    <div>
      <div className="flex justify-between items-center mb-5">
        <h2 className="text-xl font-bold text-gray-800">
          Orders <span className="text-gray-400 font-normal text-base">({orders.length})</span>
        </h2>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm outline-none focus:border-blue-500 bg-white"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map(s => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map(o => (
            <div key={o.id} className="bg-white rounded-xl shadow-md overflow-hidden">
              <div
                className="flex justify-between items-center px-5 py-4 cursor-pointer flex-wrap gap-3"
                onClick={() => setExpanded(expanded === o.id ? null : o.id)}
              >
                <div className="flex gap-5 items-center flex-wrap">
                  <span className="font-bold text-gray-800">#{o.id}</span>
                  {o.user && <span className="text-sm text-gray-500">{o.user.username}</span>}
                  <span className="text-sm text-gray-400">{new Date(o.created_at).toLocaleDateString()}</span>
                  <span className="font-bold text-blue-600">${o.amount.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge label={o.order_status} />
                  <span className="text-gray-400 text-sm">{expanded === o.id ? "▴" : "▾"}</span>
                </div>
              </div>

              {expanded === o.id && (
                <div className="border-t border-gray-100 px-5 pb-5 pt-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Items</p>
                      {(o.items ?? []).map((item, i) => (
                        <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-50">
                          <span>{item.product_name} × {item.quantity}</span>
                          <strong>${item.subtotal.toFixed(2)}</strong>
                        </div>
                      ))}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Shipping</p>
                      {o.address
                        ? <p className="text-sm text-gray-600">{o.address.street}, {o.address.city}, {o.address.country}</p>
                        : <p className="text-sm text-gray-400">No address on file</p>
                      }
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 items-center pt-2 border-t border-gray-50">
                    <span className="text-xs font-semibold text-gray-500 uppercase">Update Status:</span>
                    {ORDER_STATUSES.filter(s => s !== o.order_status).map(s => (
                      <button
                        key={s}
                        disabled={busy === o.id}
                        onClick={() => updateStatus(o.id, s)}
                        className="px-3 py-1 text-xs font-semibold rounded border border-gray-200 text-gray-600 hover:bg-gray-50 transition disabled:opacity-50 capitalize"
                      >
                        {busy === o.id ? "…" : s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="bg-white rounded-xl shadow-md p-10 text-center text-gray-400 text-sm">No orders found.</div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Payments ─────────────────────────────────────────────────────────────────

function PaymentsTab({ onCount }: { onCount: (n: number) => void }) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading]   = useState(true);
  const [busy, setBusy]         = useState<number | null>(null);
  const [toast, setToast]       = useState("");

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/payments/admin/all`, { headers: authHeaders() });
      if (r.ok) { const d = await r.json(); setPayments(d.payments ?? []); onCount((d.payments ?? []).length); }
    } finally {
      setLoading(false);
    }
  }, [onCount]);

  useEffect(() => { load(); }, [load]);

  const refund = async (id: number) => {
    if (!confirm("Issue refund for this payment?")) return;
    setBusy(id);
    try {
      const r = await fetch(`${API}/payments/admin/${id}/refund`, { method: "POST", headers: authHeaders() });
      showToast(r.ok ? "Refund issued successfully" : "Refund failed");
      load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      {toast && (
        <div
          style={{ position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)", zIndex: 9999 }}
          className={`px-6 py-3 rounded-lg text-white text-sm font-semibold shadow-lg ${toast.includes("failed") ? "bg-red-500" : "bg-green-500"}`}
        >
          {toast}
        </div>
      )}

      <h2 className="text-xl font-bold text-gray-800 mb-5">
        Payments <span className="text-gray-400 font-normal text-base">({payments.length})</span>
      </h2>

      {loading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : (
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {["Pay ID", "Order ID", "Method", "Amount", "Status", "Date", "Action"].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={p.id} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <td className="px-4 py-3 text-gray-400">#{p.id}</td>
                  <td className="px-4 py-3 font-semibold">#{p.order_id}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{p.payment_method.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 font-bold text-blue-600">${p.amount.toFixed(2)}</td>
                  <td className="px-4 py-3"><Badge label={p.payment_status} /></td>
                  <td className="px-4 py-3 text-gray-400">{new Date(p.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {p.payment_status === "completed" ? (
                      <button
                        onClick={() => refund(p.id)}
                        disabled={busy === p.id}
                        className="px-3 py-1 text-xs font-semibold rounded border border-yellow-200 text-yellow-700 hover:bg-yellow-50 transition disabled:opacity-50"
                      >
                        {busy === p.id ? "…" : "Refund"}
                      </button>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {payments.length === 0 && <p className="text-center text-gray-400 py-10 text-sm">No payments found.</p>}
        </div>
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function AdminPanel() {
  const navigate            = useNavigate();
  const [tab, setTab]       = useState<Tab>("dashboard");
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!getUser()) navigate("/login");
  }, [navigate]);

  const onCountUsers      = useCallback((n: number) => setCounts(p => ({ ...p, users:      n })), []);
  const onCountCategories = useCallback((n: number) => setCounts(p => ({ ...p, categories: n })), []);
  const onCountProducts   = useCallback((n: number) => setCounts(p => ({ ...p, products:   n })), []);
  const onCountOrders     = useCallback((n: number) => setCounts(p => ({ ...p, orders:     n })), []);
  const onCountPayments   = useCallback((n: number) => setCounts(p => ({ ...p, payments:   n })), []);

  const tabs: { id: Tab; label: string }[] = [
    { id: "dashboard",  label: "Dashboard"  },
    { id: "users",      label: "Users"      },
    { id: "categories", label: "Categories" },
    { id: "products",   label: "Products"   },
    { id: "orders",     label: "Orders"     },
    { id: "payments",   label: "Payments"   },
  ];

  return (
    <div className="min-h-screen bg-gray-100 px-4 py-8">
      <div className="max-w-7xl mx-auto">

        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Admin Panel</h1>
            <p className="text-sm text-gray-500 mt-0.5">Manage your store</p>
          </div>
          <button
            onClick={() => navigate("/")}
            className="border border-gray-300 bg-white text-gray-600 px-4 py-2 rounded-md text-sm hover:bg-gray-50 transition"
          >
            ← Back to Store
          </button>
        </div>

        {/* ── Tab Bar ── */}
        <div className="bg-white rounded-xl shadow-md p-2 mb-6 flex flex-wrap gap-1">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition flex items-center gap-2 ${
                tab === t.id ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              {t.label}
              {t.id !== "dashboard" && counts[t.id] !== undefined && (
                <span className={`text-xs rounded-full px-1.5 py-0.5 font-bold ${
                  tab === t.id ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"
                }`}>
                  {counts[t.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── Tab Content ── */}
        {tab === "dashboard"  && <Dashboard />}
        {tab === "users"      && <UsersTab      onCount={onCountUsers}      />}
        {tab === "categories" && <CategoriesTab onCount={onCountCategories} />}
        {tab === "products"   && <ProductsTab   onCount={onCountProducts}   />}
        {tab === "orders"     && <OrdersTab     onCount={onCountOrders}     />}
        {tab === "payments"   && <PaymentsTab   onCount={onCountPayments}   />}

      </div>
    </div>
  );
}