import pytest

def test_reviews_creation_and_aggregation(client):
    # Customer 1
    client.post("/api/v1/auth/register", json={"email": "cust1@example.com", "password": "password"})
    token1 = client.post("/api/v1/auth/token", data={"username": "cust1@example.com", "password": "password"}).json()["access_token"]
    
    # Customer 2
    client.post("/api/v1/auth/register", json={"email": "cust2@example.com", "password": "password"})
    token2 = client.post("/api/v1/auth/token", data={"username": "cust2@example.com", "password": "password"}).json()["access_token"]
    
    # Admin
    client.post("/api/v1/auth/register", json={"email": "admin@example.com", "password": "password", "role": "admin"})
    admin_token = client.post("/api/v1/auth/token", data={"username": "admin@example.com", "password": "password"}).json()["access_token"]
    
    # Seed product
    prod = client.post("/api/v1/products", json={"name": "Widget", "price": 10.0, "stock": 100}, headers={"Authorization": f"Bearer {admin_token}"}).json()
    prod_id = prod["id"]
    
    # Submit review 1 (rating=4)
    resp = client.post(f"/api/v1/products/{prod_id}/reviews", json={"rating": 4, "comment": "Good"}, headers={"Authorization": f"Bearer {token1}"})
    assert resp.status_code == 201
    
    # Submit duplicate review (fails)
    resp = client.post(f"/api/v1/products/{prod_id}/reviews", json={"rating": 5}, headers={"Authorization": f"Bearer {token1}"})
    assert resp.status_code == 400
    
    # Submit invalid review rating=6 (fails with 422)
    resp = client.post(f"/api/v1/products/{prod_id}/reviews", json={"rating": 6}, headers={"Authorization": f"Bearer {token2}"})
    assert resp.status_code == 422
    
    # Submit review 2 (rating=5)
    resp = client.post(f"/api/v1/products/{prod_id}/reviews", json={"rating": 5, "comment": "Great!"}, headers={"Authorization": f"Bearer {token2}"})
    assert resp.status_code == 201
    review_id = resp.json()["id"]
    
    # Read product detail and check dynamic rating
    prod_resp = client.get(f"/api/v1/products/{prod_id}")
    assert prod_resp.status_code == 200
    assert prod_resp.json()["average_rating"] == 4.5
    assert prod_resp.json()["reviews_count"] == 2
    
    # Customer 1 attempts to delete Customer 2's review (fails)
    resp = client.delete(f"/api/v1/reviews/{review_id}", headers={"Authorization": f"Bearer {token1}"})
    assert resp.status_code == 403
    
    # Admin deletes Customer 2's review (succeeds)
    resp = client.delete(f"/api/v1/reviews/{review_id}", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 204
    
    # Verify product detail update (1 review left, avg rating 4.0)
    prod_resp = client.get(f"/api/v1/products/{prod_id}")
    assert prod_resp.json()["average_rating"] == 4.0
    assert prod_resp.json()["reviews_count"] == 1
