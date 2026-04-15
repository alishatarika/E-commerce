import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getToken, authHeaders } from "../utils/auth";

const API = "http://localhost:8000";

type CartItem = {
  id: number;
  quantity: number;
  product: {
    product_name: string;
    price: number;
    images?: { image_url: string }[];
  };
};

export default function Cart() {
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!getToken()) {
      navigate("/login");
      return;
    }

    loadCart();
  }, );

  const loadCart = async () => {
    try {
      const res = await fetch(`${API}/cart/`, {
        headers: authHeaders(), 
      });

      if (!res.ok) {
        throw new Error("Failed to fetch cart");
      }

      const data = await res.json();

      const cartItems = data.cart_items || [];
      setItems(cartItems);
      const totalPrice = cartItems.reduce(
        (sum: number, item: CartItem) =>
          sum + item.product.price * item.quantity,
        0
      );

      setTotal(totalPrice);
    } catch (error) {
      console.error("Error loading cart:", error);
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  const updateQuantity = async (id: number, quantity: number) => {
    if (quantity < 1) return; 

    await fetch(`${API}/cart/${id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ quantity }),
    });

    loadCart(); 
  };

  const removeItem = async (id: number) => {
    await fetch(`${API}/cart/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });

    loadCart(); 
  };

  if (loading) {
    return <h2 style={{ textAlign: "center" }}>Loading Cart...</h2>;
  }

  return (
    <div style={{ padding: "40px", minHeight: "100vh", background: "#f3f4f6" }}>
      <h1>My Cart</h1>

      {items.length === 0 ? (
          <div
            style={{
              background: "#fff",
              padding: "60px",
              borderRadius: "12px",
              textAlign: "center",
            }}
          >
            <h2>Your cart is empty</h2>
            <button
              onClick={() => navigate("/")}
              style={{
                marginTop: "20px",
                padding: "12px 24px",
                background: "#2563eb",
                color: "#fff",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Go to Shop
            </button>
          </div>
        ) : (
        <div style={{ display: "flex", gap: "40px" }}>
          <div style={{ flex: 2 }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  background: "white",
                  padding: "20px",
                  marginBottom: "20px",
                  borderRadius: "10px",
                  display: "flex",
                  gap: "20px",
                  alignItems: "center",
                }}
              >
                <img
                  src={item.product.images?.[0]?.image_url || ""}
                  alt={item.product.product_name}
                  width={80}
                  height={80}
                  style={{ objectFit: "cover", background: "#eee" }}
                />
                <div style={{ flex: 1 }}>
                  <h3>{item.product.product_name}</h3>
                  <p>Price: ${item.product.price}</p>
                  <div>
                    <button
                      onClick={() =>
                        updateQuantity(item.id, item.quantity - 1)
                      }
                    >
                      -
                    </button>

                    <span style={{ margin: "0 10px" }}>
                      {item.quantity}
                    </span>

                    <button
                      onClick={() =>
                        updateQuantity(item.id, item.quantity + 1)
                      }
                    >
                      +
                    </button>

                    <button
                      onClick={() => removeItem(item.id)}
                      style={{ marginLeft: "20px", color: "red" }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <h3>
                  $
                  {(item.product.price * item.quantity).toFixed(2)}
                </h3>
              </div>
            ))}
          </div>
          <div
            style={{
              flex: 1,
              background: "white",
              padding: "20px",
              borderRadius: "10px",
              height: "fit-content",
            }}
          >
            <h2>Order Summary</h2>
            <hr />
            <h3>Total: ${total.toFixed(2)}</h3>

            <button
              onClick={() => navigate("/checkout")}
              style={{
                width: "100%",
                padding: "12px",
                marginTop: "20px",
                background: "black",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  );
}