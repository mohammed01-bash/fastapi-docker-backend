import os
import sys

for key, value in {
    "DATABASE_HOSTNAME": "localhost",
    "DATABASE_PORT": "5432",
    "DATABASE_PASSWORD": "test",
    "DATABASE_NAME": "test",
    "DATABASE_USERNAME": "test",
    "SECRET_KEY": "test-secret-key-for-ci-0123456789abcdef",
    "ALGORITHM": "HS256",
    "ACCESS_TOKEN_EXPIRE_MINUTES": "30",
}.items():
    os.environ.setdefault(key, value)

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import main
from database import get_db
from models import Base

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


main.app.dependency_overrides[get_db] = override_get_db
main.send_welcome_email = lambda **kwargs: None


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(main.app) as c:
        yield c


def create_user(client, email="alice@example.com", username="alice", password="secret123"):
    res = client.post(
        "/users",
        json={"username": username, "email": email, "password": password, "age": 25},
    )
    assert res.status_code == 201, res.text
    return res.json()


def login(client, email="alice@example.com", password="secret123"):
    res = client.post("/login", data={"username": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def alice(client):
    user = create_user(client)
    return user, login(client)


@pytest.fixture()
def bob(client):
    user = create_user(client, email="bob@example.com", username="bob")
    return user, login(client, email="bob@example.com")


def test_register_and_login(client):
    user = create_user(client)
    assert user["email"] == "alice@example.com"
    assert user["is_active"] is True
    assert "password" not in user

    res = client.post("/login", data={"username": "alice@example.com", "password": "secret123"})
    assert res.status_code == 200
    body = res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]


def test_register_duplicate_email(client):
    create_user(client)
    res = client.post(
        "/users",
        json={"username": "alice2", "email": "alice@example.com", "password": "secret123", "age": 30},
    )
    assert res.status_code == 409


def test_login_wrong_password(client):
    create_user(client)
    res = client.post("/login", data={"username": "alice@example.com", "password": "wrong"})
    assert res.status_code == 401


def test_get_me(client, alice):
    user, headers = alice
    res = client.get("/users/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["id"] == user["id"]


def test_get_me_unauthenticated(client):
    assert client.get("/users/me").status_code == 401


def test_cannot_update_other_user(client, alice, bob):
    _, alice_headers = alice
    bob_user, _ = bob
    res = client.patch(f"/users/{bob_user['id']}", json={"username": "hacked"}, headers=alice_headers)
    assert res.status_code == 403


def test_cannot_deactivate_other_user(client, alice, bob):
    _, alice_headers = alice
    bob_user, _ = bob
    res = client.patch(f"/users/{bob_user['id']}/deactivate", headers=alice_headers)
    assert res.status_code == 403


def test_update_own_profile(client, alice):
    user, headers = alice
    res = client.patch(f"/users/{user['id']}", json={"username": "alice_new"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["username"] == "alice_new"


def test_posts_crud(client, alice):
    user, headers = alice

    res = client.post("/posts", json={"title": "Hello", "content": "World"}, headers=headers)
    assert res.status_code == 201
    post = res.json()
    assert post["author_id"] == user["id"]

    res = client.get("/posts")
    assert res.status_code == 200
    assert [p["id"] for p in res.json()] == [post["id"]]

    res = client.patch(f"/posts/{post['id']}", json={"title": "Updated"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["title"] == "Updated"

    res = client.delete(f"/posts/{post['id']}", headers=headers)
    assert res.status_code == 204
    assert client.get(f"/posts/{post['id']}").status_code == 404


def test_create_post_requires_auth(client):
    assert client.post("/posts", json={"title": "x", "content": "y"}).status_code == 401


def test_update_post_forbidden_for_non_author(client, alice, bob):
    _, alice_headers = alice
    _, bob_headers = bob
    post = client.post("/posts", json={"title": "A", "content": "B"}, headers=alice_headers).json()

    res = client.patch(f"/posts/{post['id']}", json={"title": "Hack"}, headers=bob_headers)
    assert res.status_code == 403
    res = client.delete(f"/posts/{post['id']}", headers=bob_headers)
    assert res.status_code == 403


def test_posts_hidden_after_author_deactivation(client, alice, bob):
    alice_user, alice_headers = alice
    _, bob_headers = bob
    alice_post = client.post("/posts", json={"title": "Alice", "content": "a"}, headers=alice_headers).json()
    bob_post = client.post("/posts", json={"title": "Bob", "content": "b"}, headers=bob_headers).json()

    assert len(client.get("/posts").json()) == 2
    assert client.get(f"/posts/{alice_post['id']}").status_code == 200
    assert len(client.get(f"/users/{alice_user['id']}/posts").json()) == 1

    res = client.patch(f"/users/{alice_user['id']}/deactivate", headers=alice_headers)
    assert res.status_code == 200
    assert res.json()["is_active"] is False

    assert [p["id"] for p in client.get("/posts").json()] == [bob_post["id"]]
    assert client.get(f"/posts/{alice_post['id']}").status_code == 404
    assert client.get(f"/users/{alice_user['id']}/posts").json() == []

    res = client.post("/login", data={"username": "alice@example.com", "password": "secret123"})
    assert res.status_code == 401
