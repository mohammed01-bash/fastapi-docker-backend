from fastapi import FastAPI, status, HTTPException, Depends, Response, BackgroundTasks
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
import time

from database import get_db
from models import UserModel, PostModel
from schemas import (
    UserCreate, UserResponse, UserUpdate,
    PostCreate, PostResponse, PostUpdate
)
from utils import hash_password, create_access_token, verify_password
from oauth2 import get_current_user

app = FastAPI()

origins = [
     "http://127.0.0.1",
     "http://localhost",
     "http://localhost:3000",
     "http://127.0.0.1:3000",
     "http://localhost:5173",
     "http://127.0.0.1:5173",
     "http://localhost:5500",
     "http://127.0.0.1:5500",
     "http://mon-app.com",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def send_welcome_email(email: str, username: str):
    time.sleep(2)
    print(f"[BACKGROUND TASK] Email de bienvenue envoyé à {email} ({username})")


@app.post("/login", status_code=status.HTTP_200_OK)
def user_login(user_credentials: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    get_user = db.query(UserModel).filter(
        UserModel.email == user_credentials.username,
        UserModel.is_active == True
    ).first()
    if not get_user or not verify_password(user_credentials.password, get_user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides"
        )
    token_jwt = create_access_token({"user_id": get_user.id})
    return {"access_token": token_jwt, "token_type": "bearer"}


@app.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, background_task: BackgroundTasks, db: Session = Depends(get_db)):
    user_exists = db.query(UserModel).filter(UserModel.email == payload.email).first()
    if user_exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"L'email {payload.email} existe déjà dans la base de données"
        )
    payload.password = hash_password(payload.password)
    new_user = UserModel(**payload.model_dump())
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    background_task.add_task(send_welcome_email, email=new_user.email, username=new_user.username)
    return new_user


@app.get("/users", response_model=List[UserResponse])
def read_users(db: Session = Depends(get_db)):
    return db.query(UserModel).filter(UserModel.is_active == True).all()


@app.get("/users/me", response_model=UserResponse, status_code=status.HTTP_200_OK)
def get_my_profile(current_user: UserModel = Depends(get_current_user)):
    return current_user


@app.get("/users/{id}", response_model=UserResponse)
def read_user(id: int, db: Session = Depends(get_db)):
    active_user = db.query(UserModel).filter(UserModel.is_active == True, UserModel.id == id).first()
    if not active_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No user with id {id}")
    return active_user


@app.patch("/users/{id}", response_model=UserResponse)
def update_user(
    id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user)
):
    if id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action non autorisée")

    user_to_update = db.query(UserModel).filter(UserModel.id == id, UserModel.is_active == True).first()
    if not user_to_update:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if payload.email and payload.email != user_to_update.email:
        user_exists = db.query(UserModel).filter(UserModel.email == payload.email).first()
        if user_exists:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already exists")

    new_datas = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "password" in new_datas:
        new_datas["password"] = hash_password(new_datas["password"])

    for key, value in new_datas.items():
        setattr(user_to_update, key, value)

    db.commit()
    db.refresh(user_to_update)
    return user_to_update


@app.patch("/users/{id}/deactivate", response_model=UserResponse)
@app.delete("/users/{id}", response_model=UserResponse)
def delete_user(
    id: int,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user)
):
    if id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action non autorisée")

    user_active = db.query(UserModel).filter(UserModel.id == id, UserModel.is_active == True).first()
    if not user_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"User {id} not found")

    user_active.is_active = False
    db.commit()
    db.refresh(user_active)
    return user_active


@app.post("/posts", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
def create_post(payload: PostCreate, db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    new_post = PostModel(**payload.model_dump(), author_id=current_user.id)
    db.add(new_post)
    db.commit()
    db.refresh(new_post)
    return new_post


@app.get("/posts", response_model=List[PostResponse])
def search_posts(db: Session = Depends(get_db), limit: int = 10, skip: int = 0, search: Optional[str] = ""):
    return (
        db.query(PostModel)
        .join(UserModel)
        .filter(UserModel.is_active == True, PostModel.title.contains(search))
        .limit(limit)
        .offset(skip)
        .all()
    )


@app.get("/users/{id}/posts", response_model=List[PostResponse])
def read_user_posts(id: int, db: Session = Depends(get_db)):
    return (
        db.query(PostModel)
        .join(UserModel)
        .filter(UserModel.is_active == True, PostModel.author_id == id)
        .all()
    )


@app.get("/posts/{id}", response_model=PostResponse)
def read_post(id: int, db: Session = Depends(get_db)):
    post = (
        db.query(PostModel)
        .join(UserModel)
        .filter(UserModel.is_active == True, PostModel.id == id)
        .first()
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


@app.patch("/posts/{id}", response_model=PostResponse)
def update_post(
    id: int,
    payload: PostUpdate,
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user)
):
    post_to_update = db.query(PostModel).filter(PostModel.id == id).first()
    if not post_to_update:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    if post_to_update.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action non autorisée")

    updated_post = payload.model_dump(exclude_unset=True, exclude_none=True)
    for key, value in updated_post.items():
        setattr(post_to_update, key, value)

    db.commit()
    db.refresh(post_to_update)
    return post_to_update


@app.delete("/users/{id}/posts", status_code=status.HTTP_200_OK)
def remove_all_posts(id: int, db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    if id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action non autorisée")

    deleted_count = db.query(PostModel).filter(PostModel.author_id == id).delete(synchronize_session=False)
    db.commit()
    return {
        "message": "Les publications de l'utilisateur ont été supprimées avec succès",
        "deleted_count": deleted_count
    }


@app.delete("/posts/{id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_post(id: int, db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    post_to_delete = db.query(PostModel).filter(PostModel.id == id).first()
    if not post_to_delete:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    if post_to_delete.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action non autorisée")

    db.delete(post_to_delete)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
