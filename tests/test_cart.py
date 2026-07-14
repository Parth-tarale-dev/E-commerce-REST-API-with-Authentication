import pytest

def test_cart_operations(client):
    # Customer register/login
    client.post("/api/v1/auth/register", json={"email": "cust@example.com", "password": "password"})
    cust_token = client.post("/api/v1/auth/token", data={"username": "cust@example.com", "password": "password"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {cust_token}"}
    
    # Admin register/login to seed products
    client.post("/api/v1/auth/register", json={"email": "admin@example.com", "password": "password", "role": "admin"})
    admin_token = client.post("/api/v1/auth/token", data={"username": "admin@example.com", "password": "password"}).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    
    # Create product with stock=5, price=10.0
    prod = client.post("/api/v1/products", json={"name": "Book", "price": 10.0, "stock": 5}, headers=admin_headers).json()
    prod_id = prod["id"]
    
    # Read empty cart
    response = client.get("/api/v1/cart", headers=headers)
    assert response.status_code == 200
    assert response.json()["total_amount"] == 0.0
    assert len(response.json()["items"]) == 0
    
    # Add quantity=2 to cart
    response = client.post("/api/v1/cart/items", json={"product_id": prod_id, "quantity": 2}, headers=headers)
    assert response.status_code == 201
    
    # Verify cart state
    response = client.get("/api/v1/cart", headers=headers)
    assert response.status_code == 200
    assert response.json()["total_amount"] == 20.0
    assert len(response.json()["items"]) == 1
    assert response.json()["items"][0]["quantity"] == 2
    
    # Exceed stock limit (adding 4 more makes 6, stock is 5)
    response = client.post("/api/v1/cart/items", json={"product_id": prod_id, "quantity": 4}, headers=headers)
    assert response.status_code == 400
    
    # Direct edit to 3 (within stock)
    response = client.put(f"/api/v1/cart/items/{prod_id}", json={"quantity": 3}, headers=headers)
    assert response.status_code == 200
    assert response.json()["quantity"] == 3
    
    # Verify total
    response = client.get("/api/v1/cart", headers=headers)
    assert response.json()["total_amount"] == 30.0
    
    # Delete item
    response = client.delete(f"/api/v1/cart/items/{prod_id}", headers=headers)
    assert response.status_code == 204
    
    # Empty cart check
    response = client.get("/api/v1/cart", headers=headers)
    assert len(response.json()["items"]) == 0
