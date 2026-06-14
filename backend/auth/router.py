import httpx, uuid
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import RedirectResponse
from passlib.context import CryptContext
from datetime import datetime, timezone
from pydantic import BaseModel, EmailStr
from db.client import get_db, settings
from auth.dependencies import create_access_token, create_refresh_token, decode_token, get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
GOOGLE_AUTH  = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN = "https://oauth2.googleapis.com/token"
GOOGLE_INFO  = "https://www.googleapis.com/oauth2/v3/userinfo"

class RegisterBody(BaseModel):
    email: EmailStr
    password: str
    full_name: str

class LoginBody(BaseModel):
    email: EmailStr
    password: str

class RefreshBody(BaseModel):
    refresh_token: str

def _resp(user):
    return {
        "access_token":  create_access_token(user["id"]),
        "refresh_token": create_refresh_token(user["id"]),
        "token_type":    "bearer",
        "user": {"id":user["id"],"email":user["email"],"full_name":user.get("full_name"),"avatar_url":user.get("avatar_url"),"plan":user.get("plan","free")}
    }

@router.post("/register", status_code=201)
async def register(body: RegisterBody):
    db = get_db()
    if await db.users.find_one({"email": body.email}):
        raise HTTPException(409, "Email already registered")
    if len(body.password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    user = {"id":str(uuid.uuid4()),"email":body.email,"hashed_password":pwd.hash(body.password),
            "full_name":body.full_name,"role":"user","is_active":True,"plan":"free",
            "created_at":datetime.utcnow(),
            "preferences":{"default_exchange":"NSE","default_timeframe":"1y","theme":"dark"}}
    await db.users.insert_one(user)
    return _resp(user)

@router.post("/login")
async def login(body: LoginBody):
    db   = get_db()
    user = await db.users.find_one({"email": body.email, "is_active": True})
    if not user or not user.get("hashed_password") or not pwd.verify(body.password, user["hashed_password"]):
        raise HTTPException(401, "Invalid email or password")
    await db.users.update_one({"id": user["id"]}, {"$set": {"last_login": datetime.utcnow()}})
    return _resp(user)

@router.post("/refresh")
async def refresh(body: RefreshBody):
    payload = decode_token(body.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(401, "Invalid token type")
    db   = get_db()
    user = await db.users.find_one({"id": payload["sub"], "is_active": True})
    if not user:
        raise HTTPException(401, "User not found")
    return _resp(user)

@router.get("/me")
async def me(current_user: dict = Depends(get_current_user)):
    return {k: v for k, v in current_user.items() if k not in ["hashed_password","_id"]}

@router.get("/google")
async def google_login():
    params = (f"?client_id={settings.GOOGLE_CLIENT_ID}&redirect_uri={settings.GOOGLE_REDIRECT_URI}"
              f"&response_type=code&scope=openid email profile&access_type=offline")
    return RedirectResponse(GOOGLE_AUTH + params)

@router.get("/google/callback")
async def google_callback(code: str):
    async with httpx.AsyncClient() as client:
        tr = await client.post(GOOGLE_TOKEN, data={"code":code,"client_id":settings.GOOGLE_CLIENT_ID,
            "client_secret":settings.GOOGLE_CLIENT_SECRET,"redirect_uri":settings.GOOGLE_REDIRECT_URI,
            "grant_type":"authorization_code"})
        if tr.status_code != 200:
            raise HTTPException(400, "Google auth failed")
        g_token = tr.json()["access_token"]
        ur = await client.get(GOOGLE_INFO, headers={"Authorization": f"Bearer {g_token}"})
        gu = ur.json()
    db   = get_db()
    user = await db.users.find_one({"google_id": gu["sub"]})
    if not user:
        user = await db.users.find_one({"email": gu["email"]})
    if not user:
        user = {"id":str(uuid.uuid4()),"email":gu["email"],"full_name":gu.get("name",""),
                "avatar_url":gu.get("picture",""),"google_id":gu["sub"],"role":"user",
                "is_active":True,"plan":"free","created_at":datetime.utcnow(),
                "preferences":{"default_exchange":"NSE","default_timeframe":"1y","theme":"dark"}}
        await db.users.insert_one(user)
    else:
        await db.users.update_one({"id":user["id"]},{"$set":{"google_id":gu["sub"],"avatar_url":gu.get("picture",""),"last_login":datetime.utcnow()}})
    at = create_access_token(user["id"])
    rt = create_refresh_token(user["id"])
    return RedirectResponse(f"{settings.FRONTEND_URL}/auth/callback#access_token={at}&refresh_token={rt}")
