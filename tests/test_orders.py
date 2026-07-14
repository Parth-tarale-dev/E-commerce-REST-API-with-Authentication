import pytest

def test_order_checkout_and_status_transitions(client):
    # Customer registers/logs in
    client.post("/api/v1/auth/register", json={"email": "cust@example.com", "password": "password"})
    cust_token = client.post("/api/v1/auth/token", data={"username": "cust@example.com", "password": "password"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {cust_token}"}
    
    # Admin registers/logs in
    client.post("/api/v1/auth/register", json={"email": "admin@example.com", "password": "password", "role": "admin"})
    admin_token = client.post("/api/v1/auth/token", data={"username": "admin@example.com", "password": "password"}).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    
    # Seed product: Book (price=15.0, stock=5)
    prod = client.post("/api/v1/products", json={"name": "Book", "price": 15.0, "stock": 5}, headers=admin_headers).json()
    prod_id = prod["id"]
    
    # Place order on empty cart (should fail)
    response = client.post("/api/v1/orders", headers=headers)
    assert response.status_code == 400
    assert response.json()["detail"] == "Your cart is empty"
    
    # Add quantity=3 to cart
    client.post("/api/v1/cart/items", json={"product_id": prod_id, "quantity": 3}, headers=headers)
    
    # Place order (should succeed)
    response = client.post("/api/v1/orders", headers=headers)
    assert response.status_code == 201
    order_data = response.json()
    order_id = order_data["id"]
    assert order_data["status"] == "pending"
    assert order_data["total_amount"] == 45.0
    assert len(order_data["items"]) == 1
    assert order_data["items"][0]["quantity"] == 3
    assert order_data["items"][0]["price_at_purchase"] == 15.0
    
    # Verify cart is empty
    cart_resp = client.get("/api/v1/cart", headers=headers)
    assert len(cart_resp.json()["items"]) == 0
    
    # Verify stock decremented: 5 - 3 = 2
    prod_resp = client.get(f"/api/v1/products/{prod_id}")
    assert prod_resp.json()["stock"] == 2
    
    # Admin transitions status to 'processing'
    status_resp = client.put(f"/api/v1/orders/{order_id}/status", json={"status": "processing"}, headers=admin_headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "processing"
    
    # Admin cancels order (restores stock)
    cancel_resp = client.put(f"/api/v1/orders/{order_id}/status", json={"status": "cancelled"}, headers=admin_headers)
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"
    
    # Verify stock restored to 5
    prod_resp = client.get(f"/api/v1/products/{prod_id}")
    assert prod_resp.json()["stock"] == 5
    
    # Admin tries to reactivate but first another user buys 4, leaving stock=1
    client.post("/api/v1/auth/register", json={"email": "cust2@example.com", "password": "password"})
    cust2_token = client.post("/api/v1/auth/token", data={"username": "cust2@example.com", "password": "password"}).json()["access_token"]
    cust2_headers = {"Authorization": f"Bearer {cust2_token}"}
    
    # cust2 buys 4
    client.post("/api/v1/cart/items", json={"product_id": prod_id, "quantity": 4}, headers=cust2_headers)
    client.post("/api/v1/orders", headers=cust2_headers)
    
    # Verify stock is now 1
    prod_resp = client.get(f"/api/v1/products/{prod_id}")
    assert prod_resp.json()["stock"] == 1
    
    # Admin tries to reactivate the first order (requires 3, but stock is 1) - should fail
    reactivate_resp = client.put(f"/api/v1/orders/{order_id}/status", json={"status": "pending"}, headers=admin_headers)
    assert reactivate_resp.status_code == 400
    assert "Insufficient stock" in reactivate_resp.json()["detail"]
