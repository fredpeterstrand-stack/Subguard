from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Helper function for ObjectId
def str_id(obj_id):
    return str(obj_id) if obj_id else None

# Define Models
class PriceHistoryItem(BaseModel):
    date: datetime
    amount: float

class SubscriptionCreate(BaseModel):
    name: str
    category: str = "other"
    cost: float
    billing_cycle: str = "monthly"  # monthly, yearly, weekly
    next_payment_date: datetime
    start_date: Optional[datetime] = None
    logo_key: Optional[str] = None
    cancel_url: Optional[str] = None
    cancel_guide: Optional[List[str]] = None

class SubscriptionUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    cost: Optional[float] = None
    billing_cycle: Optional[str] = None
    next_payment_date: Optional[datetime] = None
    is_active: Optional[bool] = None
    usage_score: Optional[int] = None
    logo_key: Optional[str] = None
    cancel_url: Optional[str] = None
    cancel_guide: Optional[List[str]] = None

class Subscription(BaseModel):
    id: str
    name: str
    category: str
    cost: float
    billing_cycle: str
    next_payment_date: datetime
    start_date: datetime
    is_active: bool = True
    usage_score: int = 50  # 0-100
    price_history: List[PriceHistoryItem] = []
    logo_key: Optional[str] = None
    cancel_url: Optional[str] = None
    cancel_guide: Optional[List[str]] = None
    total_spent: float = 0.0
    created_at: datetime

class NotificationCreate(BaseModel):
    subscription_id: Optional[str] = None
    type: str  # price_increase, duplicate_service, unused_subscription, payment_reminder
    title: str
    message: str

class Notification(BaseModel):
    id: str
    subscription_id: Optional[str] = None
    type: str
    title: str
    message: str
    is_read: bool = False
    created_at: datetime

# Popular services with default data
POPULAR_SERVICES = {
    "netflix": {
        "name": "Netflix",
        "category": "streaming",
        "cancel_url": "https://www.netflix.com/cancelplan",
        "cancel_guide": [
            "Logga in på netflix.com",
            "Klicka på din profilikon",
            "Välj 'Konto'",
            "Klicka på 'Avsluta medlemskap'",
            "Bekräfta uppsägningen"
        ]
    },
    "spotify": {
        "name": "Spotify",
        "category": "music",
        "cancel_url": "https://www.spotify.com/account/subscription/",
        "cancel_guide": [
            "Logga in på spotify.com/account",
            "Gå till 'Prenumeration'",
            "Klicka på 'Ändra eller avsluta'",
            "Välj 'Avsluta Premium'",
            "Bekräfta uppsägningen"
        ]
    },
    "disney_plus": {
        "name": "Disney+",
        "category": "streaming",
        "cancel_url": "https://www.disneyplus.com/account/subscription",
        "cancel_guide": [
            "Logga in på disneyplus.com",
            "Klicka på din profil",
            "Välj 'Konto'",
            "Under 'Prenumeration', klicka på 'Avsluta'",
            "Bekräfta uppsägningen"
        ]
    },
    "hbo_max": {
        "name": "HBO Max",
        "category": "streaming",
        "cancel_url": "https://play.hbomax.com/settings/subscription",
        "cancel_guide": [
            "Logga in på hbomax.com",
            "Gå till Inställningar",
            "Välj 'Prenumeration'",
            "Klicka på 'Avsluta prenumeration'",
            "Bekräfta uppsägningen"
        ]
    },
    "youtube_premium": {
        "name": "YouTube Premium",
        "category": "streaming",
        "cancel_url": "https://www.youtube.com/paid_memberships",
        "cancel_guide": [
            "Logga in på youtube.com",
            "Klicka på din profil",
            "Välj 'Köp och medlemskap'",
            "Klicka på 'Hantera medlemskap'",
            "Välj 'Avsluta medlemskap'"
        ]
    },
    "apple_music": {
        "name": "Apple Music",
        "category": "music",
        "cancel_url": "https://support.apple.com/sv-se/HT202039",
        "cancel_guide": [
            "Öppna Inställningar på din iPhone",
            "Tryck på ditt namn högst upp",
            "Välj 'Prenumerationer'",
            "Hitta Apple Music",
            "Tryck på 'Avsluta prenumeration'"
        ]
    },
    "amazon_prime": {
        "name": "Amazon Prime",
        "category": "shopping",
        "cancel_url": "https://www.amazon.se/gp/primecentral",
        "cancel_guide": [
            "Logga in på amazon.se",
            "Gå till 'Konto & listor'",
            "Välj 'Prime-medlemskap'",
            "Klicka på 'Avsluta medlemskap'",
            "Bekräfta uppsägningen"
        ]
    },
    "microsoft_365": {
        "name": "Microsoft 365",
        "category": "productivity",
        "cancel_url": "https://account.microsoft.com/services",
        "cancel_guide": [
            "Logga in på account.microsoft.com",
            "Gå till 'Tjänster och prenumerationer'",
            "Hitta Microsoft 365",
            "Klicka på 'Hantera'",
            "Välj 'Avsluta prenumeration'"
        ]
    },
    "gym": {
        "name": "Gym",
        "category": "fitness",
        "cancel_guide": [
            "Kontakta ditt gym direkt",
            "Be om uppsägningsblankett",
            "Fyll i och skicka in",
            "Spara bekräftelse"
        ]
    },
    "viaplay": {
        "name": "Viaplay",
        "category": "streaming",
        "cancel_url": "https://viaplay.se/konto",
        "cancel_guide": [
            "Logga in på viaplay.se",
            "Gå till 'Mitt konto'",
            "Välj 'Prenumeration'",
            "Klicka på 'Avsluta prenumeration'",
            "Bekräfta uppsägningen"
        ]
    }
}

# Mock detected subscriptions from "bank"
MOCK_BANK_DETECTIONS = [
    {"name": "Netflix", "cost": 169, "logo_key": "netflix", "detected_date": "2025-06-15"},
    {"name": "Spotify", "cost": 119, "logo_key": "spotify", "detected_date": "2025-06-10"},
    {"name": "Gym", "cost": 399, "logo_key": "gym", "detected_date": "2025-06-01"},
]

# Routes
@api_router.get("/")
async def root():
    return {"message": "Prenumerations-vakten API"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

# Subscription endpoints
@api_router.post("/subscriptions", response_model=Subscription)
async def create_subscription(sub: SubscriptionCreate):
    now = datetime.utcnow()
    
    # Get service info if available
    service_info = POPULAR_SERVICES.get(sub.logo_key, {})
    
    sub_dict = {
        "name": sub.name,
        "category": sub.category or service_info.get("category", "other"),
        "cost": sub.cost,
        "billing_cycle": sub.billing_cycle,
        "next_payment_date": sub.next_payment_date,
        "start_date": sub.start_date or now,
        "is_active": True,
        "usage_score": 50,
        "price_history": [{"date": now, "amount": sub.cost}],
        "logo_key": sub.logo_key,
        "cancel_url": sub.cancel_url or service_info.get("cancel_url"),
        "cancel_guide": sub.cancel_guide or service_info.get("cancel_guide", []),
        "total_spent": 0.0,
        "created_at": now
    }
    
    result = await db.subscriptions.insert_one(sub_dict)
    sub_dict["id"] = str(result.inserted_id)
    
    return Subscription(**sub_dict)

@api_router.get("/subscriptions", response_model=List[Subscription])
async def get_subscriptions(active_only: bool = False):
    query = {"is_active": True} if active_only else {}
    subs = await db.subscriptions.find(query).to_list(1000)
    
    result = []
    for sub in subs:
        sub["id"] = str(sub["_id"])
        # Calculate total spent based on duration and billing cycle
        start = sub.get("start_date", sub.get("created_at", datetime.utcnow()))
        months = max(1, (datetime.utcnow() - start).days // 30)
        if sub.get("billing_cycle") == "yearly":
            sub["total_spent"] = sub["cost"] * (months // 12 + 1)
        elif sub.get("billing_cycle") == "weekly":
            sub["total_spent"] = sub["cost"] * (months * 4)
        else:
            sub["total_spent"] = sub["cost"] * months
        result.append(Subscription(**sub))
    
    return result

@api_router.get("/subscriptions/{sub_id}", response_model=Subscription)
async def get_subscription(sub_id: str):
    try:
        sub = await db.subscriptions.find_one({"_id": ObjectId(sub_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid subscription ID")
    
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    sub["id"] = str(sub["_id"])
    
    # Calculate total spent
    start = sub.get("start_date", sub.get("created_at", datetime.utcnow()))
    months = max(1, (datetime.utcnow() - start).days // 30)
    if sub.get("billing_cycle") == "yearly":
        sub["total_spent"] = sub["cost"] * (months // 12 + 1)
    elif sub.get("billing_cycle") == "weekly":
        sub["total_spent"] = sub["cost"] * (months * 4)
    else:
        sub["total_spent"] = sub["cost"] * months
    
    return Subscription(**sub)

@api_router.put("/subscriptions/{sub_id}", response_model=Subscription)
async def update_subscription(sub_id: str, update: SubscriptionUpdate):
    try:
        existing = await db.subscriptions.find_one({"_id": ObjectId(sub_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid subscription ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    
    # If cost changed, add to price history
    if "cost" in update_dict and update_dict["cost"] != existing.get("cost"):
        price_history = existing.get("price_history", [])
        price_history.append({"date": datetime.utcnow(), "amount": update_dict["cost"]})
        update_dict["price_history"] = price_history
    
    if update_dict:
        await db.subscriptions.update_one(
            {"_id": ObjectId(sub_id)},
            {"$set": update_dict}
        )
    
    updated = await db.subscriptions.find_one({"_id": ObjectId(sub_id)})
    updated["id"] = str(updated["_id"])
    
    return Subscription(**updated)

@api_router.delete("/subscriptions/{sub_id}")
async def delete_subscription(sub_id: str):
    try:
        result = await db.subscriptions.delete_one({"_id": ObjectId(sub_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid subscription ID")
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    return {"message": "Subscription deleted successfully"}

# Cost overview endpoint
@api_router.get("/overview")
async def get_cost_overview():
    subs = await db.subscriptions.find({"is_active": True}).to_list(1000)
    
    monthly_cost = 0.0
    for sub in subs:
        cost = sub.get("cost", 0)
        cycle = sub.get("billing_cycle", "monthly")
        
        if cycle == "yearly":
            monthly_cost += cost / 12
        elif cycle == "weekly":
            monthly_cost += cost * 4.33
        else:
            monthly_cost += cost
    
    yearly_cost = monthly_cost * 12
    
    return {
        "monthly_cost": round(monthly_cost, 0),
        "yearly_cost": round(yearly_cost, 0),
        "active_subscriptions": len(subs),
        "currency": "kr"
    }

# Mock bank integration endpoint
@api_router.get("/bank/detect")
async def detect_bank_subscriptions():
    """Mock endpoint that simulates bank detection of subscriptions"""
    # Get existing subscriptions to avoid duplicates
    existing = await db.subscriptions.find().to_list(1000)
    existing_names = [s.get("name", "").lower() for s in existing]
    
    # Filter out already added subscriptions
    new_detections = [
        d for d in MOCK_BANK_DETECTIONS 
        if d["name"].lower() not in existing_names
    ]
    
    return {
        "detected": new_detections,
        "message": f"Hittade {len(new_detections)} möjliga prenumerationer"
    }

# Popular services endpoint
@api_router.get("/services")
async def get_popular_services():
    return {
        "services": [
            {"key": k, **v} for k, v in POPULAR_SERVICES.items()
        ]
    }

# Notifications endpoints
@api_router.get("/notifications", response_model=List[Notification])
async def get_notifications(unread_only: bool = False):
    query = {"is_read": False} if unread_only else {}
    notifications = await db.notifications.find(query).sort("created_at", -1).to_list(100)
    
    result = []
    for n in notifications:
        n["id"] = str(n["_id"])
        result.append(Notification(**n))
    
    return result

@api_router.post("/notifications", response_model=Notification)
async def create_notification(notif: NotificationCreate):
    now = datetime.utcnow()
    notif_dict = {
        **notif.dict(),
        "is_read": False,
        "created_at": now
    }
    
    result = await db.notifications.insert_one(notif_dict)
    notif_dict["id"] = str(result.inserted_id)
    
    return Notification(**notif_dict)

@api_router.put("/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str):
    try:
        await db.notifications.update_one(
            {"_id": ObjectId(notif_id)},
            {"$set": {"is_read": True}}
        )
    except:
        raise HTTPException(status_code=400, detail="Invalid notification ID")
    
    return {"message": "Notification marked as read"}

@api_router.delete("/notifications/{notif_id}")
async def delete_notification(notif_id: str):
    try:
        await db.notifications.delete_one({"_id": ObjectId(notif_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid notification ID")
    
    return {"message": "Notification deleted"}

# Generate smart notifications based on subscriptions
@api_router.post("/notifications/generate")
async def generate_smart_notifications():
    subs = await db.subscriptions.find({"is_active": True}).to_list(1000)
    generated_count = 0
    
    for sub in subs:
        # Check for unused subscriptions (low usage score)
        if sub.get("usage_score", 50) < 20:
            notif = {
                "subscription_id": str(sub["_id"]),
                "type": "unused_subscription",
                "title": f"{sub['name']} används sällan",
                "message": f"Du har inte använt {sub['name']} på länge. Överväg att säga upp prenumerationen och spara {sub['cost']} kr/mån.",
                "is_read": False,
                "created_at": datetime.utcnow()
            }
            await db.notifications.insert_one(notif)
            generated_count += 1
        
        # Check for payment reminders (within 3 days)
        next_payment = sub.get("next_payment_date")
        if next_payment:
            if isinstance(next_payment, str):
                next_payment = datetime.fromisoformat(next_payment.replace('Z', '+00:00'))
            days_until = (next_payment - datetime.utcnow()).days
            if 0 <= days_until <= 3:
                notif = {
                    "subscription_id": str(sub["_id"]),
                    "type": "payment_reminder",
                    "title": f"Betalning för {sub['name']} snart",
                    "message": f"Din prenumeration på {sub['name']} ({sub['cost']} kr) dras om {days_until} dagar.",
                    "is_read": False,
                    "created_at": datetime.utcnow()
                }
                await db.notifications.insert_one(notif)
                generated_count += 1
    
    # Check for duplicate categories
    categories = {}
    for sub in subs:
        cat = sub.get("category", "other")
        if cat not in categories:
            categories[cat] = []
        categories[cat].append(sub)
    
    for cat, cat_subs in categories.items():
        if len(cat_subs) > 1 and cat in ["streaming", "music"]:
            names = ", ".join([s["name"] for s in cat_subs])
            total = sum([s["cost"] for s in cat_subs])
            notif = {
                "subscription_id": None,
                "type": "duplicate_service",
                "title": f"Flera {cat}-tjänster",
                "message": f"Du har flera liknande tjänster: {names}. Totalt {total} kr/mån. Behöver du alla?",
                "is_read": False,
                "created_at": datetime.utcnow()
            }
            await db.notifications.insert_one(notif)
            generated_count += 1
    
    return {"generated": generated_count, "message": f"{generated_count} notiser har skapats"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
