import pytest

def test_categories_crud(client):
    # Customer registers/logs in
    client.post("/api/v1/auth/register", json={"email": "cust@example.com", "password": "password"})
    cust_token = client.post("/api/v1/auth/token", data={"username": "cust@example.com", "password": "password"}).json()["access_token"]
    
    # Admin registers/logs in
    client.post("/api/v1/auth/register", json={"email": "admin@example.com", "password": "password", "role": "admin"})
    admin_token = client.post("/api/v1/auth/token", data={"username": "admin@example.com", "password": "password"}).json()["access_token"]
    
    # Customer tries to create category (Forbidden)
    response = client.post(
        "/api/v1/categories",
        json={"name": "Electronics", "description": "Electronic items"},
        headers={"Authorization": f"Bearer {cust_token}"}
    )
    assert response.status_code == 403
    
    # Admin creates category
    response = client.post(
        "/api/v1/categories",
        json={"name": "Electronics", "description": "Electronic items"},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert response.status_code == 201
    cat_id = response.json()["id"]
    
    # Retrieve categories (no auth required)
    response = client.get("/api/v1/categories")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Electronics"

def test_products_filtering_and_sorting(client):
    # Register admin
    client.post("/api/v1/auth/register", json={"email": "admin@example.com", "password": "password", "role": "admin"})
    admin_token = client.post("/api/v1/auth/token", data={"username": "admin@example.com", "password": "password"}).json()["access_token"]
    
    # Create categories
    cat1_id = client.post("/api/v1/categories", json={"name": "Tech"}, headers={"Authorization": f"Bearer {admin_token}"}).json()["id"]
    cat2_id = client.post("/api/v1/categories", json={"name": "Books"}, headers={"Authorization": f"Bearer {admin_token}"}).json()["id"]
    
    # Create products
    client.post("/api/v1/products", json={"name": "Laptop", "description": "High end laptop", "price": 1200.0, "stock": 5, "category_id": cat1_id}, headers={"Authorization": f"Bearer {admin_token}"})
    client.post("/api/v1/products", json={"name": "Smartphone", "description": "Latest device", "price": 800.0, "stock": 10, "category_id": cat1_id}, headers={"Authorization": f"Bearer {admin_token}"})
    client.post("/api/v1/products", json={"name": "Python Guide", "description": "Learn coding", "price": 50.0, "stock": 50, "category_id": cat2_id}, headers={"Authorization": f"Bearer {admin_token}"})
    
    # Search
    response = client.get("/api/v1/products?search=lap")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Laptop"
    
    # Category filter
    response = client.get(f"/api/v1/products?category_id={cat1_id}")
    assert response.status_code == 200
    assert len(response.json()) == 2
    
    # Price filtering
    response = client.get("/api/v1/products?min_price=100.0&max_price=900.0")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Smartphone"
    
    # Sorting
    response = client.get("/api/v1/products?sort_by=price_desc")
    assert response.status_code == 200
    names = [p["name"] for p in response.json()]
    assert names == ["Laptop", "Smartphone", "Python Guide"]
