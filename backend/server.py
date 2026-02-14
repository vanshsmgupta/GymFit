from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timedelta
from bson import ObjectId
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Enums
class PlanType(str, Enum):
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    YEARLY = "yearly"

class PaymentStatus(str, Enum):
    PAID = "paid"
    UNPAID = "unpaid"

class MemberStatus(str, Enum):
    ACTIVE = "active"
    EXPIRING = "expiring"
    EXPIRED = "expired"

# Helper function to calculate plan end date
def calculate_end_date(start_date: datetime, plan_type: PlanType) -> datetime:
    if plan_type == PlanType.MONTHLY:
        return start_date + timedelta(days=30)
    elif plan_type == PlanType.QUARTERLY:
        return start_date + timedelta(days=90)
    elif plan_type == PlanType.YEARLY:
        return start_date + timedelta(days=365)
    return start_date

# Helper function to determine member status
def get_member_status(plan_end_date: datetime) -> MemberStatus:
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    days_until_expiry = (plan_end_date - today).days
    
    if days_until_expiry < 0:
        return MemberStatus.EXPIRED
    elif days_until_expiry <= 5:
        return MemberStatus.EXPIRING
    else:
        return MemberStatus.ACTIVE

# Models
class MemberBase(BaseModel):
    name: str
    phone: str
    email: str
    joining_date: datetime
    plan_type: PlanType
    plan_start_date: datetime
    amount_paid: float
    payment_status: PaymentStatus = PaymentStatus.UNPAID

class MemberCreate(MemberBase):
    pass

class MemberUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    plan_type: Optional[PlanType] = None
    plan_start_date: Optional[datetime] = None
    amount_paid: Optional[float] = None
    payment_status: Optional[PaymentStatus] = None

class Member(MemberBase):
    id: str
    plan_end_date: datetime
    status: MemberStatus
    created_at: datetime
    updated_at: datetime

class MemberRenewal(BaseModel):
    plan_type: PlanType
    amount_paid: float
    payment_status: PaymentStatus = PaymentStatus.PAID

class StaffBase(BaseModel):
    name: str
    phone: str
    email: str
    role: str
    joining_date: datetime
    salary: float

class StaffCreate(StaffBase):
    pass

class StaffUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    salary: Optional[float] = None

class Staff(StaffBase):
    id: str
    created_at: datetime
    updated_at: datetime

class DashboardStats(BaseModel):
    total_members: int
    active_members: int
    expiring_members: int
    defaulters: int
    total_staff: int

class NotificationSettings(BaseModel):
    reminder_5_days: bool = True
    reminder_3_days: bool = True
    reminder_1_day: bool = True
    firebase_server_key: Optional[str] = None

# Helper to convert MongoDB document to Member
def doc_to_member(doc: dict) -> Member:
    plan_end_date = doc.get('plan_end_date', calculate_end_date(doc['plan_start_date'], doc['plan_type']))
    status = get_member_status(plan_end_date)
    return Member(
        id=str(doc['_id']),
        name=doc['name'],
        phone=doc['phone'],
        email=doc['email'],
        joining_date=doc['joining_date'],
        plan_type=doc['plan_type'],
        plan_start_date=doc['plan_start_date'],
        plan_end_date=plan_end_date,
        amount_paid=doc['amount_paid'],
        payment_status=doc['payment_status'],
        status=status,
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

def doc_to_staff(doc: dict) -> Staff:
    return Staff(
        id=str(doc['_id']),
        name=doc['name'],
        phone=doc['phone'],
        email=doc['email'],
        role=doc['role'],
        joining_date=doc['joining_date'],
        salary=doc['salary'],
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Gym Management API"}

# Dashboard Stats
@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats():
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    five_days_later = today + timedelta(days=5)
    
    # Get all members
    members = await db.members.find().to_list(10000)
    
    total_members = len(members)
    active_count = 0
    expiring_count = 0
    defaulters_count = 0
    
    for doc in members:
        plan_end_date = doc.get('plan_end_date')
        if plan_end_date:
            status = get_member_status(plan_end_date)
            if status == MemberStatus.ACTIVE:
                active_count += 1
            elif status == MemberStatus.EXPIRING:
                expiring_count += 1
            elif status == MemberStatus.EXPIRED:
                defaulters_count += 1
    
    # Get total staff
    total_staff = await db.staff.count_documents({})
    
    return DashboardStats(
        total_members=total_members,
        active_members=active_count,
        expiring_members=expiring_count,
        defaulters=defaulters_count,
        total_staff=total_staff
    )

# Member CRUD Operations
@api_router.post("/members", response_model=Member)
async def create_member(member: MemberCreate):
    plan_end_date = calculate_end_date(member.plan_start_date, member.plan_type)
    
    member_dict = member.dict()
    member_dict['plan_end_date'] = plan_end_date
    member_dict['created_at'] = datetime.utcnow()
    member_dict['updated_at'] = datetime.utcnow()
    
    result = await db.members.insert_one(member_dict)
    
    created_member = await db.members.find_one({"_id": result.inserted_id})
    return doc_to_member(created_member)

@api_router.get("/members", response_model=List[Member])
async def get_members():
    members = await db.members.find().to_list(10000)
    return [doc_to_member(m) for m in members]

@api_router.get("/members/{member_id}", response_model=Member)
async def get_member(member_id: str):
    try:
        member = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    return doc_to_member(member)

@api_router.put("/members/{member_id}", response_model=Member)
async def update_member(member_id: str, member_update: MemberUpdate):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    update_data = {k: v for k, v in member_update.dict().items() if v is not None}
    
    # Recalculate end date if plan type or start date changed
    if 'plan_type' in update_data or 'plan_start_date' in update_data:
        plan_type = update_data.get('plan_type', existing['plan_type'])
        plan_start_date = update_data.get('plan_start_date', existing['plan_start_date'])
        update_data['plan_end_date'] = calculate_end_date(plan_start_date, plan_type)
    
    update_data['updated_at'] = datetime.utcnow()
    
    await db.members.update_one(
        {"_id": ObjectId(member_id)},
        {"$set": update_data}
    )
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return doc_to_member(updated)

@api_router.delete("/members/{member_id}")
async def delete_member(member_id: str):
    try:
        result = await db.members.delete_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    
    return {"message": "Member deleted successfully"}

# Renew member
@api_router.post("/members/{member_id}/renew", response_model=Member)
async def renew_member(member_id: str, renewal: MemberRenewal):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    # New plan starts today
    new_start_date = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    new_end_date = calculate_end_date(new_start_date, renewal.plan_type)
    
    update_data = {
        'plan_type': renewal.plan_type,
        'plan_start_date': new_start_date,
        'plan_end_date': new_end_date,
        'amount_paid': renewal.amount_paid,
        'payment_status': renewal.payment_status,
        'updated_at': datetime.utcnow()
    }
    
    await db.members.update_one(
        {"_id": ObjectId(member_id)},
        {"$set": update_data}
    )
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return doc_to_member(updated)

# Get defaulters (expired members)
@api_router.get("/defaulters", response_model=List[Member])
async def get_defaulters():
    members = await db.members.find().to_list(10000)
    defaulters = []
    
    for doc in members:
        plan_end_date = doc.get('plan_end_date')
        if plan_end_date:
            status = get_member_status(plan_end_date)
            if status == MemberStatus.EXPIRED:
                defaulters.append(doc_to_member(doc))
    
    return defaulters

# Get expiring members (within 5 days)
@api_router.get("/expiring", response_model=List[Member])
async def get_expiring_members():
    members = await db.members.find().to_list(10000)
    expiring = []
    
    for doc in members:
        plan_end_date = doc.get('plan_end_date')
        if plan_end_date:
            status = get_member_status(plan_end_date)
            if status == MemberStatus.EXPIRING:
                expiring.append(doc_to_member(doc))
    
    return expiring

# Staff CRUD Operations
@api_router.post("/staff", response_model=Staff)
async def create_staff(staff: StaffCreate):
    staff_dict = staff.dict()
    staff_dict['created_at'] = datetime.utcnow()
    staff_dict['updated_at'] = datetime.utcnow()
    
    result = await db.staff.insert_one(staff_dict)
    
    created = await db.staff.find_one({"_id": result.inserted_id})
    return doc_to_staff(created)

@api_router.get("/staff", response_model=List[Staff])
async def get_all_staff():
    staff_list = await db.staff.find().to_list(10000)
    return [doc_to_staff(s) for s in staff_list]

@api_router.get("/staff/{staff_id}", response_model=Staff)
async def get_staff(staff_id: str):
    try:
        staff = await db.staff.find_one({"_id": ObjectId(staff_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid staff ID")
    
    if not staff:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    return doc_to_staff(staff)

@api_router.put("/staff/{staff_id}", response_model=Staff)
async def update_staff(staff_id: str, staff_update: StaffUpdate):
    try:
        existing = await db.staff.find_one({"_id": ObjectId(staff_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid staff ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    update_data = {k: v for k, v in staff_update.dict().items() if v is not None}
    update_data['updated_at'] = datetime.utcnow()
    
    await db.staff.update_one(
        {"_id": ObjectId(staff_id)},
        {"$set": update_data}
    )
    
    updated = await db.staff.find_one({"_id": ObjectId(staff_id)})
    return doc_to_staff(updated)

@api_router.delete("/staff/{staff_id}")
async def delete_staff(staff_id: str):
    try:
        result = await db.staff.delete_one({"_id": ObjectId(staff_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid staff ID")
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Staff not found")
    
    return {"message": "Staff deleted successfully"}

# Settings endpoint - save notification settings
@api_router.post("/settings")
async def save_settings(settings: NotificationSettings):
    settings_dict = settings.dict()
    settings_dict['updated_at'] = datetime.utcnow()
    
    await db.settings.update_one(
        {"type": "notifications"},
        {"$set": settings_dict, "$setOnInsert": {"type": "notifications"}},
        upsert=True
    )
    return {"message": "Settings saved successfully"}

@api_router.get("/settings")
async def get_settings():
    settings = await db.settings.find_one({"type": "notifications"})
    if settings:
        return NotificationSettings(
            reminder_5_days=settings.get('reminder_5_days', True),
            reminder_3_days=settings.get('reminder_3_days', True),
            reminder_1_day=settings.get('reminder_1_day', True),
            firebase_server_key=settings.get('firebase_server_key')
        )
    return NotificationSettings()

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
