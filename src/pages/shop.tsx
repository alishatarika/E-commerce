import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, authHeaders } from "../utils/auth";

const API = "http://localhost:8000";

interface Category {
  id: number;
  category_name: string;
  status: boolean;
}

interface Product {
  id: number;
  product_name: string;
  description: string;
  price: number;
  quantity: number;
  status: boolean;
  category_id: number;
  category: Category;           // ✅ singular object, not array
  images: { image_url: string }[];
}

const ITEMS_PER_PAGE = 12;

export default function Shop() {
  const navigate = useNavigate();
  const [products, setProducts]             = useState<Product[]>([]);
  const [filtered, setFiltered]             = useState<Product[]>([]);
  const [categories, setCategories]         = useState<string[]>([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch]                 = useState("");
  const [sort, setSort]                     = useState("default");
  const [addingId, setAddingId]             = useState<number | null>(null);
  const [toast, setToast]                   = useState("");
  const [currentPage, setCurrentPage]       = useState(1);
  const [qtys, setQtys]                     = useState<Record<number, number>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const getQty = (id: number) => qtys[id] ?? 1;
  const setQty = (id: number, val: number) =>
    setQtys(prev => ({ ...prev, [id]: val }));

  useEffect(() => {
    fetch(`${API}/products/`)
      .then((r) => r.ok ? r.json() : Promise.reject(r.status))
      .then((data) => {
        const prods: Product[] = Array.isArray(data)
          ? data
          : Array.isArray(data.products)
          ? data.products
          : [];

        setProducts(prods);
        setFiltered(prods);

        // ✅ Use p.category (singular object) to extract category names
        const cats = Array.from(
          new Set(
            prods
              .map((p) => p.category?.category_name)
              .filter(Boolean)
          )
        ) as string[];

        setCategories(cats);
        setLoading(false);
      })
      .catch(() => {
        setError("Could not load products.");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let result = [...products];

    // ✅ Filter using p.category (singular object)
    if (activeCategory !== "all") {
      result = result.filter((p) => p.category?.category_name === activeCategory);
    }

    if (search.trim()) {
      result = result.filter((p) =>
        p.product_name?.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (sort === "price-asc")  result.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result.sort((a, b) => b.price - a.price);

    setFiltered(result);
    setCurrentPage(1);
  }, [activeCategory, search, sort, products]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginated  = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getPageNumbers = (): (number | "...")[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | "...")[] = [];
    if (currentPage <= 4) {
      pages.push(1, 2, 3, 4, 5, "...", totalPages);
    } else if (currentPage >= totalPages - 3) {
      pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
    }
    return pages;
  };

  const addToCart = async (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!getToken()) { navigate("/login"); return; }
    if (product.quantity === 0) { showToast("Out of stock"); return; }
    setAddingId(product.id);
    const qty = getQty(product.id);
    try {
      const res = await fetch(`${API}/cart/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ product_id: product.id, quantity: qty }),
      });
      const data = await res.json();
      if (res.status === 401) { navigate("/login"); return; }
      if (res.ok) {
        showToast(`✓ ${qty > 1 ? qty + "× " : ""}"${product.product_name}" added to cart`);
        setQty(product.id, 1);
      } else {
        showToast(typeof data.detail === "string" ? data.detail : "Could not add to cart");
      }
    } catch {
      showToast("Server error. Try again.");
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 px-4 py-8">

      {toast && (
        <div style={{
          position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)",
          background: toast.startsWith("✓") ? "#059669" : "#DC2626",
          color: "#fff", padding: "12px 28px", borderRadius: "8px",
          fontWeight: 600, fontSize: "14px", zIndex: 9999,
          boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
        }}>
          {toast}
        </div>
      )}

      <div className="max-w-7xl mx-auto">

        <div className="bg-white shadow-md rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-1">
            <h1 className="text-2xl font-bold text-gray-800">Shop</h1>
            <button
              onClick={() => navigate("/cart")}
              className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition"
            >
              View Cart
            </button>
          </div>
          <p className="text-sm text-gray-500">
            {loading
              ? "Loading…"
              : `Showing ${filtered.length === 0 ? 0 : startIndex + 1}–${Math.min(startIndex + ITEMS_PER_PAGE, filtered.length)} of ${filtered.length} products`}
          </p>

          <div className="flex flex-col md:flex-row gap-4 mt-5">
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 border border-gray-300 rounded-md px-3 py-2 outline-none focus:border-blue-500 transition"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 outline-none focus:border-blue-500 transition"
            >
              <option value="default">Sort: Default</option>
              <option value="price-asc">Price: Low → High</option>
              <option value="price-desc">Price: High → Low</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <button
              onClick={() => setActiveCategory("all")}
              className={`px-4 py-1.5 text-sm rounded-full border transition
                ${activeCategory === "all"
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 text-sm rounded-full border transition capitalize
                  ${activeCategory === cat
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"}`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-md p-4 text-center mb-6">
            {error}
          </div>
        )}

        {loading && (
          <div className="text-center text-gray-500 py-10">Loading products...</div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="text-center text-gray-500 py-10">No products found</div>
        )}

        {!loading && !error && paginated.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {paginated.map((product) => {
              const imgUrl     = product.images?.[0]?.image_url ?? "https://via.placeholder.com/200?text=No+Image";
              const isAdding   = addingId === product.id;
              const outOfStock = product.quantity === 0;
              const qty        = getQty(product.id);
              const maxQty     = Math.min(product.quantity, 99);

              return (
                <div
                  key={product.id}
                  onClick={() => navigate(`/products/${product.id}`)}
                  className="bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-md transition cursor-pointer p-4 flex flex-col"
                >
                  <div className="h-40 flex items-center justify-center mb-4 bg-gray-50 rounded-lg overflow-hidden">
                    <img
                      src={imgUrl}
                      alt={product.product_name}
                      className="max-h-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          "https://via.placeholder.com/200?text=No+Image";
                      }}
                    />
                  </div>

                  <p className="text-sm font-medium text-gray-800 line-clamp-2 mb-2">
                    {product.product_name}
                  </p>

                  {/* ✅ Category badge on each product card */}
                  {product.category?.category_name && (
                    <span className="text-xs text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full w-fit mb-2 capitalize">
                      {product.category.category_name}
                    </span>
                  )}

                  <div className="mt-auto flex items-center justify-between mb-3">
                    <span className="text-lg font-bold text-blue-600">
                      ${product.price.toFixed(2)}
                    </span>
                    <span className={`text-xs ${outOfStock ? "text-red-500" : "text-gray-400"}`}>
                      {outOfStock ? "Out of stock" : `${product.quantity} left`}
                    </span>
                  </div>

                  {!outOfStock && (
                    <div
                      className="flex items-center justify-center gap-0 mb-3 border border-gray-200 rounded-lg overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); setQty(product.id, Math.max(1, qty - 1)); }}
                        disabled={qty <= 1}
                        className={`w-9 h-9 text-base font-bold flex items-center justify-center transition
                          ${qty <= 1
                            ? "text-gray-300 cursor-not-allowed bg-gray-50"
                            : "text-gray-600 hover:bg-gray-100 active:bg-gray-200"}`}
                      >
                        −
                      </button>
                      <span className="flex-1 text-center text-sm font-semibold text-gray-800 border-x border-gray-200 h-9 flex items-center justify-center">
                        {qty}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); setQty(product.id, Math.min(maxQty, qty + 1)); }}
                        disabled={qty >= maxQty}
                        className={`w-9 h-9 text-base font-bold flex items-center justify-center transition
                          ${qty >= maxQty
                            ? "text-gray-300 cursor-not-allowed bg-gray-50"
                            : "text-gray-600 hover:bg-gray-100 active:bg-gray-200"}`}
                      >
                        +
                      </button>
                    </div>
                  )}

                  <button
                    onClick={(e) => addToCart(e, product)}
                    disabled={isAdding || outOfStock}
                    className={`py-2 rounded-md text-sm font-medium transition
                      ${outOfStock
                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                        : isAdding
                        ? "bg-blue-400 text-white cursor-wait"
                        : "bg-blue-600 text-white hover:bg-blue-700"}`}
                  >
                    {isAdding ? "Adding…" : outOfStock ? "Out of Stock" : `Add${qty > 1 ? ` ${qty}×` : ""} to Cart`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <div className="flex items-center justify-center gap-1 mt-10 flex-wrap">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className={`px-3 py-2 rounded-md text-sm font-medium border transition
                ${currentPage === 1
                  ? "border-gray-200 text-gray-300 cursor-not-allowed"
                  : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
            >
              ← Prev
            </button>

            {getPageNumbers().map((page, idx) =>
              page === "..." ? (
                <span key={`ellipsis-${idx}`} className="px-3 py-2 text-gray-400 text-sm select-none">
                  …
                </span>
              ) : (
                <button
                  key={page}
                  onClick={() => goToPage(page as number)}
                  className={`w-10 h-10 rounded-md text-sm font-medium border transition
                    ${currentPage === page
                      ? "bg-blue-600 text-white border-blue-600"
                      : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
                >
                  {page}
                </button>
              )
            )}

            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={`px-3 py-2 rounded-md text-sm font-medium border transition
                ${currentPage === totalPages
                  ? "border-gray-200 text-gray-300 cursor-not-allowed"
                  : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
            >
              Next →
            </button>
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <p className="text-center text-sm text-gray-400 mt-3">
            Page {currentPage} of {totalPages}
          </p>
        )}
      </div>
    </div>
  );
}