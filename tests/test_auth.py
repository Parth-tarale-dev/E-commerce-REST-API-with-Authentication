import pytest

def test_register_user(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password123", "full_name": "John Doe"}
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "user@example.com"
    assert data["role"] == "customer"
    assert "id" in data

def test_register_duplicate_user(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password123", "full_name": "John Doe"}
    )
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password456"}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "A user with this email already exists."

def test_login_user(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password123", "full_name": "John Doe"}
    )
    response = client.post(
        "/api/v1/auth/token",
        data={"username": "user@example.com", "password": "password123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_get_profile(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password123", "full_name": "John Doe"}
    )
    login_resp = client.post(
        "/api/v1/auth/token",
        data={"username": "user@example.com", "password": "password123"}
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    
    response = client.get("/api/v1/users/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == "user@example.com"

def test_update_profile(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "password123", "full_name": "John Doe"}
    )
    login_resp = client.post(
        "/api/v1/auth/token",
        data={"username": "user@example.com", "password": "password123"}
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    
    response = client.put(
        "/api/v1/users/me",
        json={"full_name": "Johnny Doe"},
        headers=headers
    )
    assert response.status_code == 200
    assert response.json()["full_name"] == "Johnny Doe"

def test_admin_list_users(client):
    # Customer registers and logs in
    client.post(
        "/api/v1/auth/register",
        json={"email": "customer@example.com", "password": "password123"}
    )
    cust_token = client.post(
        "/api/v1/auth/token",
        data={"username": "customer@example.com", "password": "password123"}
    ).json()["access_token"]
    
    # Admin registers and logs in
    client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "adminpassword", "role": "admin"}
    )
    admin_token = client.post(
        "/api/v1/auth/token",
        data={"username": "admin@example.com", "password": "adminpassword"}
    ).json()["access_token"]
    
    # Customer lists users (403 forbidden expected)
    response = client.get("/api/v1/users", headers={"Authorization": f"Bearer {cust_token}"})
    assert response.status_code == 403
    
    # Admin lists users (200 OK expected)
    response = client.get("/api/v1/users", headers={"Authorization": f"Bearer {admin_token}"})
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 2
