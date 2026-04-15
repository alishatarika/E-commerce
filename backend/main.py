from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import models   
from database.connection import Base, engine
from controllers.auth_controller     import router as auth_router
from controllers.user_controller     import router as user_router
from controllers.address_controller  import router as address_router
from controllers.product_controller  import router as product_router
from controllers.category_controller import router as category_router
from controllers.cart_controller     import router as cart_router
from controllers.order_controller    import router as order_router
from controllers.payment_controller  import router as payment_router
from controllers.ForgotPassword_Controller import router as forgot_router
from controllers.otp_controller import router as otp_router

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title       = "ShopEase E-Commerce API",
    description = "Complete e-commerce backend — auth via Bearer token",
    version     = "2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins     = ["http://localhost:3000", "http://localhost:5174","http://localhost:5173"],
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)

app.include_router(auth_router)
app.include_router(user_router)
app.include_router(address_router)
app.include_router(product_router)
app.include_router(category_router)
app.include_router(cart_router)
app.include_router(order_router)
app.include_router(payment_router)
app.include_router(forgot_router)
app.include_router(otp_router)

@app.get("/", tags=["Health"])
def health():
    return {"status": "ok", "message": "ShopEase API is running"}
