import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getToken, authHeaders } from "../utils/auth";

const API = "http://localhost:8000";

interface Product {
  id: number;
  product_name: string;
  price: number;
  description: string;
  quantity: number;
  status: boolean;
  images: { id: number; image_url: string }[];
  categories: { id: number; category_name: string }[];
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct]       = useState<Product | null>(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [adding, setAdding]         = useState(false);
  const [toast, setToast]           = useState("");
  const [qty, setQty]               = useState(1);
  const [selectedImg, setSelectedImg] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  useEffect(() => {
    fetch(`${API}/products/${id}`)
      .then(res => res.ok ? res.json() : Promise.reject())
      .then(data => {
        setProduct(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load product.");
        setLoading(false);
      });
  }, [id]);

  const addToCart = async () => {
    if (!product) return;
    if (!getToken()) { navigate("/login"); return; }
    if (product.quantity === 0) { showToast("Out of stock"); return; }

    setAdding(true);
    try {
      const res = await fetch(`${API}/cart/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ product_id: product.id, quantity: qty }),
      });

      if (res.ok) {
        showToast(`✓ ${qty}× "${product.product_name}" added to cart`);
      } else {
        const data = await res.json();
        if (res.status === 401) { navigate("/login"); return; }
        showToast(typeof data.detail === "string" ? data.detail : "Could not add to cart");
      }
    } catch {
      showToast("Server error");
    } finally {
      setAdding(false);
    }
  };

  if (loading)
    return <div className="text-center py-20 text-gray-500">Loading...</div>;

  if (error || !product)
    return <div className="text-center py-20 text-red-500">{error || "Product not found"}</div>;

  const images = product.images?.length
    ? product.images
    : [{ id: 0, image_url: "https://via.placeholder.com/400?text=No+Image" }];

  const outOfStock = product.quantity === 0;
  const maxQty = Math.min(product.quantity, 99);

  return (
    <div className="min-h-screen bg-gray-100 px-4 py-10">

      {toast && (
        <div style={{
          position: "fixed",
          top: 24,
          left: "50%",
          transform: "translateX(-50%)",
          background: toast.startsWith("✓") ? "#059669" : "#DC2626",
          color: "#fff",
          padding: "12px 28px",
          borderRadius: "8px",
          fontWeight: 600,
          zIndex: 9999,
          boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
        }}>
          {toast}
        </div>
      )}

      <div className="max-w-6xl mx-auto bg-white rounded-xl shadow-md p-8 grid md:grid-cols-2 gap-10">

        {/* ── Image Gallery ── */}
        <div className="flex flex-col gap-3">
          {/* Main image */}
          <div className="flex justify-center items-center bg-gray-50 rounded-lg overflow-hidden"
               style={{ height: 380 }}>
            <img
              src={images[selectedImg]?.image_url}
              alt={product.product_name}
              className="max-h-full max-w-full object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  "https://via.placeholder.com/400?text=No+Image";
              }}
            />
          </div>

          {/* Thumbnails — only show when there are multiple images */}
          {images.length > 1 && (
            <div className="flex gap-2 flex-wrap">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImg(idx)}
                  className={`w-16 h-16 rounded-md border-2 overflow-hidden transition flex-shrink-0
                    ${selectedImg === idx ? "border-blue-500" : "border-gray-200 hover:border-gray-400"}`}
                >
                  <img
                    src={img.image_url}
                    alt={`${product.product_name} ${idx + 1}`}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://via.placeholder.com/64?text=?";
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Product Info ── */}
        <div>
          <h1 className="text-3xl font-bold text-gray-800 mb-4">
            {product.product_name}
          </h1>

          <p className="text-2xl font-bold text-blue-600 mb-4">
            ${product.price.toFixed(2)}
          </p>

          <div className="flex gap-2 flex-wrap mb-4">
            {product.categories.map(cat => (
              <span
                key={cat.id}
                className="bg-gray-200 px-3 py-1 rounded-full text-sm capitalize"
              >
                {cat.category_name}
              </span>
            ))}
          </div>

          <p className="text-gray-600 mb-6">{product.description}</p>

          <p className={`mb-4 font-medium ${outOfStock ? "text-red-500" : "text-green-600"}`}>
            {outOfStock ? "Out of stock" : `${product.quantity} available`}
          </p>

          {/* ── Quantity Selector ── */}
          {!outOfStock && (
            <div className="flex items-center gap-3 mb-6">
              <span className="text-sm font-medium text-gray-700">Qty:</span>
              <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                <button
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  className={`w-10 h-10 text-lg font-bold flex items-center justify-center transition
                    ${qty <= 1
                      ? "text-gray-300 cursor-not-allowed bg-gray-50"
                      : "text-gray-700 hover:bg-gray-100 active:bg-gray-200"}`}
                >
                  −
                </button>
                <span className="w-12 text-center text-sm font-semibold text-gray-800 border-x border-gray-300 h-10 flex items-center justify-center">
                  {qty}
                </span>
                <button
                  onClick={() => setQty(q => Math.min(maxQty, q + 1))}
                  disabled={qty >= maxQty}
                  className={`w-10 h-10 text-lg font-bold flex items-center justify-center transition
                    ${qty >= maxQty
                      ? "text-gray-300 cursor-not-allowed bg-gray-50"
                      : "text-gray-700 hover:bg-gray-100 active:bg-gray-200"}`}
                >
                  +
                </button>
              </div>
              {qty >= maxQty && (
                <span className="text-xs text-orange-500">Max available</span>
              )}
            </div>
          )}

          <div className="flex gap-4">
            <button
              onClick={addToCart}
              disabled={outOfStock || adding}
              className={`px-6 py-3 rounded-lg font-medium transition
                ${outOfStock
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : adding
                  ? "bg-blue-400 text-white cursor-wait"
                  : "bg-blue-600 text-white hover:bg-blue-700"}`}
            >
              {adding ? "Adding..." : outOfStock ? "Out of Stock" : `Add ${qty > 1 ? qty + "×" : ""} to Cart`}
            </button>

            <button
              onClick={() => navigate("/shop")}
              className="px-6 py-3 rounded-lg border hover:bg-gray-50 transition"
            >
              Back to Shop
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}