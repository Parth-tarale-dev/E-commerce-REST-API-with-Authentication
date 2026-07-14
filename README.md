# E-commerce RESTful API with Authentication & Role-Based Access Control

A production-ready backend RESTful API for an e-commerce platform built from scratch in Python using **FastAPI**, **SQLAlchemy**, and **PostgreSQL** / **SQLite**. Secure endpoint design is guaranteed using **JWT (JSON Web Tokens)**.

## Features
- **User Authentication**: Secure user registration, password hashing (`bcrypt`), and JWT-based authentication.
- **Role-Based Access Control (RBAC)**: Distinct permissions for `customer` and `admin` roles.
- **Detailed Product Catalog**: Product search, price filtering, category filtering, pagination, and sorting (price high-to-low, low-to-high, newest first).
- **Shopping Cart**: Add items, update quantities with dynamic stock limits, delete single items, and clear the cart.
- **Order Processing**: Place orders from the cart, deduct stock, lock current prices, view order history, and update order statuses.
- **Advanced Cancel/Restore Stock Logic**: Transitioning orders to "cancelled" restores the stock; reactivating them checks and deducts stock.
- **Reviews & Ratings**: Add review comments and rating scores (validated to 1–5 stars) per product, compute average rating and count on product details dynamically, and prevent duplicate reviews.
- **Containerization**: Prepared for rapid deployment via Docker and Docker Compose.
- **Test Suite**: Fully covered using Pytest with in-memory SQLite sandboxing.

---

## Tech Stack
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/)
- **ASGI Server**: [Uvicorn](https://www.uvicorn.org/)
- **ORM**: [SQLAlchemy 2.0](https://www.sqlalchemy.org/)
- **Validation**: [Pydantic V2](https://docs.pydantic.dev/)
- **Database**: PostgreSQL (Docker environment) & SQLite (local fallback/testing)
- **Security**: JWT (`python-jose[cryptography]`) & Hashing (`passlib[bcrypt]`)
- **Testing**: `pytest` & `httpx`

---

## DB Schema

```mermaid
erDiagram
    User {
        int id PK
        string email UK
        string hashed_password
        string full_name
        string role "customer / admin"
        datetime created_at
        datetime updated_at
    }
    Category {
        int id PK
        string name UK
        string description
    }
    Product {
        int id PK
        string name
        string description
        float price
        int stock
        int category_id FK
        datetime created_at
        datetime updated_at
    }
    CartItem {
        int id PK
        int user_id FK
        int product_id FK
        int quantity
    }
    Order {
        int id PK
        int user_id FK
        string status "pending / processing / shipped / delivered / cancelled"
        float total_amount
        datetime created_at
        datetime updated_at
    }
    OrderItem {
        int id PK
        int order_id FK
        int product_id FK
        int quantity
        float price_at_purchase
    }
    Review {
        int id PK
        int user_id FK
        int product_id FK
        int rating "1 to 5"
        string comment
        datetime created_at
    }

    User ||--o{ CartItem : "has"
    User ||--o{ Order : "places"
    User ||--o{ Review : "writes"
    Category ||--o{ Product : "contains"
    Product ||--o{ CartItem : "added_to"
    Product ||--o{ OrderItem : "part_of"
    Product ||--o{ Review : "reviewed_by"
    Order ||--|{ OrderItem : "contains"
```

---

## Getting Started

### Local Setup (Without Docker)

1. **Clone/Open the workspace directory** and install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. **Launch the application locally**:
   ```bash
   uvicorn app.main:app --reload
   ```
   *Note: On launch, SQLite `ecommerce.db` will be initialized automatically in the project directory.*

3. **Access Interactive Swagger Docs**:
   Go to [http://localhost:8000/docs](http://localhost:8000/docs) in your browser.

---

### Containerized Setup (With Docker Compose)

To launch the app with a PostgreSQL instance:

1. **Start the containers**:
   ```bash
   docker-compose up --build
   ```
2. **Access Swagger Docs**:
   Go to [http://localhost:8000/docs](http://localhost:8000/docs).

---

## API Endpoints Reference

### 1. Authentication
* **`POST /api/v1/auth/register`**: Register a user.
  - Payload:
    ```json
    {
      "email": "user@example.com",
      "password": "password123",
      "full_name": "John Doe",
      "role": "customer"
    }
    ```
* **`POST /api/v1/auth/token`**: Log in using OAuth2 Username Password fields to retrieve a JWT Token.
  - Content-Type: `application/x-www-form-urlencoded`
  - Body: `username=user@example.com&password=password123`
  - Response: `{"access_token": "...", "token_type": "bearer"}`

### 2. Users
* **`GET /api/v1/users/me`**: Fetch current user profile details. *(Authenticated)*
* **`PUT /api/v1/users/me`**: Modify current user profile (full name, password). *(Authenticated)*
* **`GET /api/v1/users`**: List all users. *(Admin only)*

### 3. Categories & Products
* **`GET /api/v1/categories`**: List all product categories.
* **`POST /api/v1/categories`**: Create a category. *(Admin only)*
* **`PUT /api/v1/categories/{id}`**: Update category metadata. *(Admin only)*
* **`DELETE /api/v1/categories/{id}`**: Remove a category. *(Admin only)*
* **`GET /api/v1/products`**: Fetch listing of products. Supports queries:
  - `search` (Search titles/descriptions)
  - `category_id` (Filter by Category)
  - `min_price`, `max_price` (Filter by price range)
  - `sort_by` (`price_asc`, `price_desc`, `newest`)
  - `page`, `size` (Pagination)
* **`GET /api/v1/products/{id}`**: Retrieve detailed product metadata, including average rating and count computed on-the-fly.
* **`POST /api/v1/products`**: Create a product. *(Admin only)*
* **`PUT /api/v1/products/{id}`**: Update product details. *(Admin only)*
* **`DELETE /api/v1/products/{id}`**: Remove a product. *(Admin only)*

### 4. Shopping Cart
* **`GET /api/v1/cart`**: Get items in cart and the aggregated total. *(Authenticated)*
* **`POST /api/v1/cart/items`**: Add item (increment quantity or insert if not present). Validates stock limits. *(Authenticated)*
* **`PUT /api/v1/cart/items/{product_id}`**: Change item quantity directly. Validates stock limits. *(Authenticated)*
* **`DELETE /api/v1/cart/items/{product_id}`**: Remove item from cart. *(Authenticated)*
* **`DELETE /api/v1/cart`**: Clear all cart items. *(Authenticated)*

### 5. Orders
* **`POST /api/v1/orders`**: Checkout active cart. Creates order record, snapshots prices, deducts stock, and clears the cart. *(Authenticated)*
* **`GET /api/v1/orders`**: Fetch order history (Admins see all records, Customers see only their own). *(Authenticated)*
* **`GET /api/v1/orders/{id}`**: Fetch details of a single order. *(Owner or Admin)*
* **`PUT /api/v1/orders/{id}/status`**: Update status (`pending`, `processing`, `shipped`, `delivered`, `cancelled`). Cancelling automatically restocks items. Reactivating a cancelled order checks and deducts stock. *(Admin only)*

### 6. Reviews
* **`GET /api/v1/products/{product_id}/reviews`**: List reviews for a product.
* **`POST /api/v1/products/{product_id}/reviews`**: Submit review rating (1 to 5 stars) and comment. Prevents multiple reviews by the same user. *(Authenticated)*
* **`DELETE /api/v1/reviews/{id}`**: Remove review. *(Author or Admin)*

---

## Test Suite Execution

Run the Pytest suite (creates an isolated SQLite environment in memory):
```bash
pytest
```
