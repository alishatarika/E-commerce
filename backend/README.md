# ShopEase Backend v2.0

## 🚀 Setup

```bash
pip install -r requirements.txt
```

Edit `database/connection.py` with your MySQL credentials:
```python
DATABASE_URL = "mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/ecommerce_db"
```

### Run with auto table creation (dev)
```bash
uvicorn main:app --reload
```

### Run with Alembic migrations (production recommended)
```bash
# First time
alembic upgrade head

# After model changes
alembic revision --autogenerate -m "describe your change"
alembic upgrade head

# Rollback one step
alembic downgrade -1
```

---

## 🔐 Authorization — Bearer Token Only

**No cookies.** Every protected request needs:
```
Authorization: Bearer <your_token>
```

### How to get a token:
```
POST /auth/login
Content-Type: application/x-www-form-urlencoded

username=john@email.com&password=YourPass@123
```

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": { ... }
}
```

### How to use in Swagger (/docs):
1. Call `POST /auth/login` — copy the `access_token`
2. Click **Authorize 🔒** button (top right)
3. Enter: `Bearer eyJ...your_token_here`
4. Click **Authorize** — all routes now work

### How to use in Postman:
- Tab → Authorization → Bearer Token → paste token

---

## 📋 Database Schema

```
user
 └── addresses (1 user → many addresses, one marked is_default)
 └── cart      (1 user → many cart items)
 └── order_history (1 user → many orders)
      └── order_item  (1 order → many products)   ← multiple products per order
      └── payment     (1 order → 1 payment, one-to-one)
      └── tracking    (1 order → many tracking updates)

product
 └── product_category (many categories per product)
 └── product_image    (many images per product)
 └── cart             (product appears in many carts)
 └── order_item       (product appears in many order items)
```

### Key design decisions:
- `order_history` (renamed from `order`) — `order` is a reserved word in MySQL
- `order_item` — each row = one product in one order (supports multiple products)
- `address` — separate table, users can have unlimited addresses
- `payment.order_id` is UNIQUE — enforces one payment per order
- All tables use soft-delete (`deleted_at`) — nothing is truly deleted

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /auth/register | ❌ | Register |
| POST | /auth/login | ❌ | Login → get token |
| GET | /users/me | ✅ | My profile |
| PUT | /users/me | ✅ | Update profile |
| POST | /users/me/change-password | ✅ | Change password |
| GET | /users/admin/all | 👑 Admin | All users |
| DELETE | /users/admin/{id} | 👑 Admin | Deactivate user |
| GET | /addresses/ | ✅ | My addresses |
| POST | /addresses/ | ✅ | Add address |
| PUT | /addresses/{id} | ✅ | Update address |
| PATCH | /addresses/{id}/set-default | ✅ | Set default |
| DELETE | /addresses/{id} | ✅ | Delete address |
| GET | /products/ | ❌ | All products |
| GET | /products/search?keyword= | ❌ | Search |
| GET | /products/{id} | ❌ | Single product |
| POST | /products/ | 👑 | Create product |
| PUT | /products/{id} | 👑 | Update product |
| DELETE | /products/{id} | 👑 | Delete product |
| POST | /products/{id}/images | 👑 | Add image |
| DELETE | /products/images/{id} | 👑 | Delete image |
| GET | /categories/ | ❌ | All categories |
| POST | /categories/ | 👑 | Create category |
| PUT | /categories/{id} | 👑 | Update category |
| DELETE | /categories/{id} | 👑 | Delete category |
| GET | /cart/ | ✅ | View cart |
| POST | /cart/ | ✅ | Add item |
| PUT | /cart/{id} | ✅ | Update quantity |
| DELETE | /cart/{id} | ✅ | Remove item |
| DELETE | /cart/clear | ✅ | Clear cart |
| POST | /orders/ | ✅ | Place order (from cart) |
| GET | /orders/my-orders | ✅ | My orders |
| GET | /orders/my-orders/{id} | ✅ | Single order |
| POST | /orders/my-orders/{id}/cancel | ✅ | Cancel order |
| GET | /orders/admin/all | 👑 | All orders |
| PUT | /orders/admin/{id}/status | 👑 | Update status |
| POST | /payments/ | ✅ | Pay for order |
| GET | /payments/order/{id} | ✅ | Payment for order |
| GET | /payments/admin/all | 👑 | All payments |
| POST | /payments/admin/{id}/refund | 👑 | Refund |
| GET | /tracking/order/{id} | ✅ | Track order |
| POST | /tracking/ | 👑 | Add tracking update |
| PUT | /tracking/{id} | 👑 | Update tracking |

---

## 👤 Making a User Admin

```sql
UPDATE user SET role = 'admin' WHERE email = 'your@email.com';
```

---

## 🔄 Typical Flow

1. `POST /auth/register` → create account
2. `POST /auth/login` → get token
3. `POST /addresses/` → add delivery address
4. `GET /products/` → browse products
5. `POST /cart/` → add items to cart (multiple products)
6. `POST /orders/` → place order with `{ "address_id": 1 }`
7. `POST /payments/` → pay with `{ "order_id": 1, "payment_method": "card" }`
8. `GET /tracking/order/1` → track your order
