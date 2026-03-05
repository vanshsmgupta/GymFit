from fastapi import FastAPI, APIRouter, HTTPException, Query, UploadFile, File
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timedelta
from bson import ObjectId
from enum import Enum
import random
import string
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ ENUMS ============
class PaymentMethod(str, Enum):
    CASH = "cash"
    ONLINE = "online"
    UPI = "upi"
    CARD = "card"

class MemberStatus(str, Enum):
    ACTIVE = "active"
    EXPIRING = "expiring"
    EXPIRED = "expired"
    INACTIVE = "inactive"

# ============ HELPERS ============
def generate_member_id():
    return 'GYM' + ''.join(random.choices(string.digits, k=6))

def calculate_end_date(start_date: datetime, months: int) -> datetime:
    return start_date + timedelta(days=months * 30)

def get_member_status(plan_end_date: datetime, is_active: bool, expiring_days: int = 10) -> MemberStatus:
    if not is_active:
        return MemberStatus.INACTIVE
    
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    days_until_expiry = (plan_end_date - today).days
    
    if days_until_expiry < 0:
        return MemberStatus.EXPIRED
    elif days_until_expiry <= expiring_days:
        return MemberStatus.EXPIRING
    else:
        return MemberStatus.ACTIVE

def sanitize_phone(phone: str, country_code: str = "91") -> str:
    """Sanitize phone number for WhatsApp link"""
    if not phone:
        return ""
    # Remove all non-numeric characters
    cleaned = ''.join(filter(str.isdigit, phone))
    # Remove leading + or country code if present
    if cleaned.startswith(country_code):
        cleaned = cleaned[len(country_code):]
    return f"{country_code}{cleaned}"

# ============ MODELS ============

class MemberBase(BaseModel):
    name: str
    phone: str
    country_code: str = "91"
    joining_date: datetime
    subscription_months: int = 1
    plan_start_date: datetime
    total_amount: float
    amount_paid: float
    is_active: bool = True
    steam_bath_enabled: bool = False
    profile_photo: Optional[str] = None  # Base64 encoded

class MemberCreate(MemberBase):
    pass

class MemberUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    country_code: Optional[str] = None
    joining_date: Optional[datetime] = None
    subscription_months: Optional[int] = None
    plan_start_date: Optional[datetime] = None
    total_amount: Optional[float] = None
    amount_paid: Optional[float] = None
    is_active: Optional[bool] = None
    steam_bath_enabled: Optional[bool] = None
    profile_photo: Optional[str] = None

class Member(MemberBase):
    id: str
    member_id: str
    plan_end_date: datetime
    outstanding_balance: float  # Renamed from pending_amount
    advance_amount: float
    status: MemberStatus
    whatsapp_link_due: Optional[str] = None
    whatsapp_link_expiry: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class MemberRenewal(BaseModel):
    subscription_months: int
    total_amount: float
    amount_paid: float

# Payment Models
class PaymentBase(BaseModel):
    member_id: str
    amount: float
    payment_method: PaymentMethod
    payment_date: datetime
    reference_id: Optional[str] = None
    notes: Optional[str] = None

class PaymentCreate(PaymentBase):
    pass

class Payment(PaymentBase):
    id: str
    member_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime

# Staff Models
class StaffBase(BaseModel):
    name: str
    phone: str
    role: str
    joining_date: datetime
    salary: float

class StaffCreate(StaffBase):
    pass

class StaffUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    salary: Optional[float] = None

class Staff(StaffBase):
    id: str
    created_at: datetime
    updated_at: datetime

# Inventory Models
class InventoryBase(BaseModel):
    product_name: str
    category: str
    stock_quantity: int
    cost_price: float
    selling_price: float
    cover_price: float  # MRP

class InventoryCreate(InventoryBase):
    pass

class InventoryUpdate(BaseModel):
    product_name: Optional[str] = None
    category: Optional[str] = None
    stock_quantity: Optional[int] = None
    cost_price: Optional[float] = None
    selling_price: Optional[float] = None
    cover_price: Optional[float] = None

class Inventory(InventoryBase):
    id: str
    created_at: datetime
    updated_at: datetime

# Sales Models
class SaleCreate(BaseModel):
    inventory_id: str
    quantity: int
    customer_name: Optional[str] = None
    customer_id: Optional[str] = None  # Link to member if exists

class Sale(BaseModel):
    id: str
    inventory_id: str
    product_name: str
    quantity: int
    cost_price: float
    selling_price: float
    total_amount: float
    profit: float
    sale_date: datetime
    customer_name: Optional[str] = None
    customer_id: Optional[str] = None
    created_at: datetime

# Dashboard Stats
class DashboardStats(BaseModel):
    total_members: int
    active_members: int
    inactive_members: int
    expiring_soon: int
    expired_members: int
    members_with_dues: int
    total_staff: int

# Financial Overview
class FinancialOverview(BaseModel):
    month: int
    year: int
    total_amount_received: float
    total_due_amount: float

# Settings
class AppSettings(BaseModel):
    expiring_soon_days: int = 10
    country_code: str = "91"
    gym_name: str = "My Gym"

# ============ DOCUMENT CONVERTERS ============

async def doc_to_member(doc: dict, settings: dict = None) -> Member:
    if settings is None:
        settings = await db.settings.find_one({"type": "app"}) or {}
    
    expiring_days = settings.get('expiring_soon_days', 10)
    country_code = settings.get('country_code', '91')
    
    plan_end_date = doc.get('plan_end_date', calculate_end_date(doc['plan_start_date'], doc.get('subscription_months', 1)))
    is_active = doc.get('is_active', True)
    status = get_member_status(plan_end_date, is_active, expiring_days)
    
    total = doc.get('total_amount', 0)
    paid = doc.get('amount_paid', 0)
    diff = total - paid
    
    outstanding_balance = max(0, diff)
    advance_amount = abs(min(0, diff))
    
    # Generate WhatsApp links
    phone = sanitize_phone(doc.get('phone', ''), doc.get('country_code', country_code))
    name = doc.get('name', '')
    
    whatsapp_link_due = None
    whatsapp_link_expiry = None
    
    if phone and outstanding_balance > 0:
        due_msg = f"Hi {name},\nYour gym payment of ₹{outstanding_balance:.0f} is pending.\nPlease clear the due amount at the earliest.\nThank you."
        whatsapp_link_due = f"https://wa.me/{phone}?text={due_msg.replace(' ', '%20').replace(chr(10), '%0A')}"
    
    if phone and status in [MemberStatus.EXPIRING, MemberStatus.EXPIRED]:
        expiry_msg = f"Hi {name},\nYour gym membership will expire on {plan_end_date.strftime('%d %b %Y')}.\nPlease renew before the expiry date to continue access.\nThank you."
        whatsapp_link_expiry = f"https://wa.me/{phone}?text={expiry_msg.replace(' ', '%20').replace(chr(10), '%0A')}"
    
    return Member(
        id=str(doc['_id']),
        member_id=doc.get('member_id', generate_member_id()),
        name=name,
        phone=doc.get('phone', ''),
        country_code=doc.get('country_code', country_code),
        joining_date=doc['joining_date'],
        subscription_months=doc.get('subscription_months', 1),
        plan_start_date=doc['plan_start_date'],
        plan_end_date=plan_end_date,
        total_amount=total,
        amount_paid=paid,
        outstanding_balance=outstanding_balance,
        advance_amount=advance_amount,
        is_active=is_active,
        steam_bath_enabled=doc.get('steam_bath_enabled', False),
        profile_photo=doc.get('profile_photo'),
        status=status,
        whatsapp_link_due=whatsapp_link_due,
        whatsapp_link_expiry=whatsapp_link_expiry,
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

def doc_to_staff(doc: dict) -> Staff:
    return Staff(
        id=str(doc['_id']),
        name=doc['name'],
        phone=doc['phone'],
        role=doc['role'],
        joining_date=doc['joining_date'],
        salary=doc['salary'],
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

def doc_to_inventory(doc: dict) -> Inventory:
    return Inventory(
        id=str(doc['_id']),
        product_name=doc['product_name'],
        category=doc['category'],
        stock_quantity=doc['stock_quantity'],
        cost_price=doc['cost_price'],
        selling_price=doc['selling_price'],
        cover_price=doc['cover_price'],
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

def doc_to_sale(doc: dict) -> Sale:
    return Sale(
        id=str(doc['_id']),
        inventory_id=doc['inventory_id'],
        product_name=doc['product_name'],
        quantity=doc['quantity'],
        cost_price=doc['cost_price'],
        selling_price=doc['selling_price'],
        total_amount=doc['total_amount'],
        profit=doc['profit'],
        sale_date=doc['sale_date'],
        customer_name=doc.get('customer_name'),
        customer_id=doc.get('customer_id'),
        created_at=doc.get('created_at', datetime.utcnow())
    )

async def doc_to_payment(doc: dict) -> Payment:
    member_name = None
    if doc.get('member_id'):
        try:
            member = await db.members.find_one({"_id": ObjectId(doc['member_id'])})
            if member:
                member_name = member.get('name')
        except:
            pass
    
    return Payment(
        id=str(doc['_id']),
        member_id=doc['member_id'],
        member_name=member_name,
        amount=doc['amount'],
        payment_method=doc['payment_method'],
        payment_date=doc['payment_date'],
        reference_id=doc.get('reference_id'),
        notes=doc.get('notes'),
        created_at=doc.get('created_at', datetime.utcnow()),
        updated_at=doc.get('updated_at', datetime.utcnow())
    )

# ============ ENDPOINTS ============

@api_router.get("/")
async def root():
    return {"message": "Gym Management Admin API v2.0"}

# ============ DASHBOARD ============

@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats():
    """Get real-time dashboard statistics with optimized queries"""
    settings = await db.settings.find_one({"type": "app"}) or {}
    expiring_days = settings.get('expiring_soon_days', 10)
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    expiring_threshold = today + timedelta(days=expiring_days)
    
    # Optimized aggregation pipeline
    pipeline = [
        {
            "$addFields": {
                "outstanding": {"$subtract": ["$total_amount", "$amount_paid"]},
                "is_expired": {"$lt": ["$plan_end_date", today]},
                "is_expiring": {
                    "$and": [
                        {"$gte": ["$plan_end_date", today]},
                        {"$lte": ["$plan_end_date", expiring_threshold]}
                    ]
                }
            }
        },
        {
            "$group": {
                "_id": None,
                "total": {"$sum": 1},
                "active": {
                    "$sum": {
                        "$cond": [
                            {
                                "$and": [
                                    {"$eq": ["$is_active", True]},
                                    {"$gte": ["$plan_end_date", today]},
                                    {"$lte": ["$outstanding", 0]}
                                ]
                            }, 1, 0
                        ]
                    }
                },
                "inactive": {
                    "$sum": {"$cond": [{"$eq": ["$is_active", False]}, 1, 0]}
                },
                "expiring": {
                    "$sum": {
                        "$cond": [
                            {
                                "$and": [
                                    {"$eq": ["$is_active", True]},
                                    "$is_expiring"
                                ]
                            }, 1, 0
                        ]
                    }
                },
                "expired": {
                    "$sum": {
                        "$cond": [
                            {
                                "$and": [
                                    {"$eq": ["$is_active", True]},
                                    "$is_expired"
                                ]
                            }, 1, 0
                        ]
                    }
                },
                "with_dues": {
                    "$sum": {"$cond": [{"$gt": ["$outstanding", 0]}, 1, 0]}
                }
            }
        }
    ]
    
    result = await db.members.aggregate(pipeline).to_list(1)
    stats = result[0] if result else {}
    
    total_staff = await db.staff.count_documents({})
    
    return DashboardStats(
        total_members=stats.get('total', 0),
        active_members=stats.get('active', 0),
        inactive_members=stats.get('inactive', 0),
        expiring_soon=stats.get('expiring', 0),
        expired_members=stats.get('expired', 0),
        members_with_dues=stats.get('with_dues', 0),
        total_staff=total_staff
    )

# ============ FINANCIAL OVERVIEW ============

@api_router.get("/financial", response_model=FinancialOverview)
async def get_financial_overview(
    month: int = Query(None, ge=1, le=12),
    year: int = Query(None, ge=2000, le=2100)
):
    """Get monthly financial overview - Total Received & Total Due"""
    today = datetime.utcnow()
    if month is None:
        month = today.month
    if year is None:
        year = today.year
    
    # Calculate month boundaries (timezone-safe)
    month_start = datetime(year, month, 1, 0, 0, 0)
    if month == 12:
        month_end = datetime(year + 1, 1, 1, 0, 0, 0)
    else:
        month_end = datetime(year, month + 1, 1, 0, 0, 0)
    
    # Total Amount Received from payments table
    payments_pipeline = [
        {
            "$match": {
                "payment_date": {"$gte": month_start, "$lt": month_end}
            }
        },
        {
            "$group": {
                "_id": None,
                "total_received": {"$sum": "$amount"}
            }
        }
    ]
    
    payments_result = await db.payments.aggregate(payments_pipeline).to_list(1)
    total_received = payments_result[0]['total_received'] if payments_result else 0
    
    # Total Due Amount - all outstanding balances
    dues_pipeline = [
        {
            "$addFields": {
                "outstanding": {"$subtract": ["$total_amount", "$amount_paid"]}
            }
        },
        {
            "$match": {
                "outstanding": {"$gt": 0}
            }
        },
        {
            "$group": {
                "_id": None,
                "total_due": {"$sum": "$outstanding"}
            }
        }
    ]
    
    dues_result = await db.members.aggregate(dues_pipeline).to_list(1)
    total_due = dues_result[0]['total_due'] if dues_result else 0
    
    return FinancialOverview(
        month=month,
        year=year,
        total_amount_received=total_received,
        total_due_amount=total_due
    )

# ============ MEMBERS ============

@api_router.post("/members", response_model=Member)
async def create_member(member: MemberCreate):
    plan_end_date = calculate_end_date(member.plan_start_date, member.subscription_months)
    
    member_dict = member.dict()
    member_dict['member_id'] = generate_member_id()
    member_dict['plan_end_date'] = plan_end_date
    member_dict['created_at'] = datetime.utcnow()
    member_dict['updated_at'] = datetime.utcnow()
    
    result = await db.members.insert_one(member_dict)
    
    # If payment was made, create payment record
    if member.amount_paid > 0:
        payment_doc = {
            'member_id': str(result.inserted_id),
            'amount': member.amount_paid,
            'payment_method': PaymentMethod.CASH,
            'payment_date': datetime.utcnow(),
            'notes': 'Initial payment',
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        await db.payments.insert_one(payment_doc)
    
    created = await db.members.find_one({"_id": result.inserted_id})
    return await doc_to_member(created)

@api_router.get("/members", response_model=List[Member])
async def get_members(
    status: Optional[str] = Query(None, description="Filter by status: active, inactive, expiring, expired"),
    has_dues: Optional[bool] = Query(None, description="Filter members with dues"),
    search: Optional[str] = Query(None, description="Search by name, phone, or member ID")
):
    """Get all members with optional filters"""
    settings = await db.settings.find_one({"type": "app"}) or {}
    members = await db.members.find().to_list(10000)
    
    results = []
    for doc in members:
        member = await doc_to_member(doc, settings)
        
        # Apply filters
        if status:
            if status == "active" and member.status != MemberStatus.ACTIVE:
                continue
            elif status == "inactive" and member.status != MemberStatus.INACTIVE:
                continue
            elif status == "expiring" and member.status != MemberStatus.EXPIRING:
                continue
            elif status == "expired" and member.status != MemberStatus.EXPIRED:
                continue
        
        if has_dues is not None:
            if has_dues and member.outstanding_balance <= 0:
                continue
            elif not has_dues and member.outstanding_balance > 0:
                continue
        
        if search:
            search_lower = search.lower()
            if not (search_lower in member.name.lower() or 
                    search_lower in member.phone or 
                    search_lower in member.member_id.lower()):
                continue
        
        results.append(member)
    
    return results

@api_router.get("/members/search", response_model=List[Member])
async def search_members(
    query: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    has_dues: Optional[bool] = Query(None),
    steam_bath: Optional[bool] = Query(None)
):
    """Advanced member search with multiple filters"""
    settings = await db.settings.find_one({"type": "app"}) or {}
    members = await db.members.find().to_list(10000)
    
    results = []
    for doc in members:
        member = await doc_to_member(doc, settings)
        
        # Text search
        if query:
            q = query.lower()
            if not (q in member.name.lower() or q in member.phone or q in member.member_id.lower()):
                continue
        
        # Status filter
        if status:
            if status == "active" and member.status != MemberStatus.ACTIVE:
                continue
            elif status == "inactive" and member.status != MemberStatus.INACTIVE:
                continue
            elif status == "expiring" and member.status != MemberStatus.EXPIRING:
                continue
            elif status == "expired" and member.status != MemberStatus.EXPIRED:
                continue
        
        # Dues filter
        if has_dues is not None:
            if has_dues and member.outstanding_balance <= 0:
                continue
            elif not has_dues and member.outstanding_balance > 0:
                continue
        
        # Steam bath filter
        if steam_bath is not None:
            if steam_bath != member.steam_bath_enabled:
                continue
        
        results.append(member)
    
    return results

@api_router.get("/members/defaulters", response_model=List[Member])
async def get_defaulters():
    """Get defaulters: ONLY inactive members with outstanding balance > 0"""
    settings = await db.settings.find_one({"type": "app"}) or {}
    members = await db.members.find({
        "is_active": False
    }).to_list(10000)
    
    defaulters = []
    for doc in members:
        member = await doc_to_member(doc, settings)
        if member.outstanding_balance > 0:
            defaulters.append(member)
    
    return defaulters

@api_router.get("/members/with-dues", response_model=List[Member])
async def get_members_with_dues():
    """Get all members with outstanding dues"""
    settings = await db.settings.find_one({"type": "app"}) or {}
    
    pipeline = [
        {
            "$addFields": {
                "outstanding": {"$subtract": ["$total_amount", "$amount_paid"]}
            }
        },
        {
            "$match": {"outstanding": {"$gt": 0}}
        }
    ]
    
    members = await db.members.aggregate(pipeline).to_list(10000)
    return [await doc_to_member(doc, settings) for doc in members]

@api_router.get("/members/{member_id}", response_model=Member)
async def get_member(member_id: str):
    try:
        member = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    return await doc_to_member(member)

@api_router.put("/members/{member_id}", response_model=Member)
async def update_member(member_id: str, member_update: MemberUpdate):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    update_data = {k: v for k, v in member_update.dict().items() if v is not None}
    
    if 'subscription_months' in update_data or 'plan_start_date' in update_data:
        months = update_data.get('subscription_months', existing.get('subscription_months', 1))
        plan_start_date = update_data.get('plan_start_date', existing['plan_start_date'])
        update_data['plan_end_date'] = calculate_end_date(plan_start_date, months)
    
    update_data['updated_at'] = datetime.utcnow()
    
    await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": update_data})
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return await doc_to_member(updated)

@api_router.delete("/members/{member_id}")
async def delete_member(member_id: str):
    try:
        result = await db.members.delete_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Member not found")
    
    return {"message": "Member deleted successfully"}

@api_router.post("/members/{member_id}/renew", response_model=Member)
async def renew_member(member_id: str, renewal: MemberRenewal):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    new_start_date = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    new_end_date = calculate_end_date(new_start_date, renewal.subscription_months)
    
    update_data = {
        'subscription_months': renewal.subscription_months,
        'plan_start_date': new_start_date,
        'plan_end_date': new_end_date,
        'total_amount': renewal.total_amount,
        'amount_paid': renewal.amount_paid,
        'is_active': True,
        'updated_at': datetime.utcnow()
    }
    
    await db.members.update_one({"_id": ObjectId(member_id)}, {"$set": update_data})
    
    # Create payment record for renewal
    if renewal.amount_paid > 0:
        payment_doc = {
            'member_id': member_id,
            'amount': renewal.amount_paid,
            'payment_method': PaymentMethod.CASH,
            'payment_date': datetime.utcnow(),
            'notes': 'Renewal payment',
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        await db.payments.insert_one(payment_doc)
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return await doc_to_member(updated)

@api_router.patch("/members/{member_id}/toggle-active", response_model=Member)
async def toggle_member_active(member_id: str):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    new_status = not existing.get('is_active', True)
    
    await db.members.update_one(
        {"_id": ObjectId(member_id)},
        {"$set": {"is_active": new_status, "updated_at": datetime.utcnow()}}
    )
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return await doc_to_member(updated)

@api_router.patch("/members/{member_id}/toggle-steam", response_model=Member)
async def toggle_steam_bath(member_id: str):
    try:
        existing = await db.members.find_one({"_id": ObjectId(member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Member not found")
    
    new_status = not existing.get('steam_bath_enabled', False)
    
    await db.members.update_one(
        {"_id": ObjectId(member_id)},
        {"$set": {"steam_bath_enabled": new_status, "updated_at": datetime.utcnow()}}
    )
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return await doc_to_member(updated)

# ============ PAYMENTS ============

@api_router.post("/payments", response_model=Payment)
async def create_payment(payment: PaymentCreate):
    # Verify member exists
    try:
        member = await db.members.find_one({"_id": ObjectId(payment.member_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid member ID")
    
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    
    payment_dict = payment.dict()
    payment_dict['created_at'] = datetime.utcnow()
    payment_dict['updated_at'] = datetime.utcnow()
    
    result = await db.payments.insert_one(payment_dict)
    
    # Update member's amount_paid
    new_amount_paid = member.get('amount_paid', 0) + payment.amount
    await db.members.update_one(
        {"_id": ObjectId(payment.member_id)},
        {"$set": {"amount_paid": new_amount_paid, "updated_at": datetime.utcnow()}}
    )
    
    created = await db.payments.find_one({"_id": result.inserted_id})
    return await doc_to_payment(created)

@api_router.get("/payments", response_model=List[Payment])
async def get_all_payments(
    month: Optional[int] = Query(None, ge=1, le=12),
    year: Optional[int] = Query(None, ge=2000, le=2100)
):
    query = {}
    
    if month and year:
        month_start = datetime(year, month, 1)
        if month == 12:
            month_end = datetime(year + 1, 1, 1)
        else:
            month_end = datetime(year, month + 1, 1)
        query['payment_date'] = {"$gte": month_start, "$lt": month_end}
    
    payments = await db.payments.find(query).sort("payment_date", -1).to_list(10000)
    return [await doc_to_payment(p) for p in payments]

@api_router.get("/payments/member/{member_id}", response_model=List[Payment])
async def get_member_payments(member_id: str):
    payments = await db.payments.find({"member_id": member_id}).sort("payment_date", -1).to_list(10000)
    return [await doc_to_payment(p) for p in payments]

# ============ STAFF ============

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
    
    await db.staff.update_one({"_id": ObjectId(staff_id)}, {"$set": update_data})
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

# ============ INVENTORY ============

@api_router.post("/inventory", response_model=Inventory)
async def create_inventory(item: InventoryCreate):
    item_dict = item.dict()
    item_dict['created_at'] = datetime.utcnow()
    item_dict['updated_at'] = datetime.utcnow()
    
    result = await db.inventory.insert_one(item_dict)
    created = await db.inventory.find_one({"_id": result.inserted_id})
    return doc_to_inventory(created)

@api_router.get("/inventory", response_model=List[Inventory])
async def get_all_inventory():
    items = await db.inventory.find().to_list(10000)
    return [doc_to_inventory(i) for i in items]

@api_router.put("/inventory/{item_id}", response_model=Inventory)
async def update_inventory(item_id: str, item_update: InventoryUpdate):
    try:
        existing = await db.inventory.find_one({"_id": ObjectId(item_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid item ID")
    
    if not existing:
        raise HTTPException(status_code=404, detail="Item not found")
    
    update_data = {k: v for k, v in item_update.dict().items() if v is not None}
    update_data['updated_at'] = datetime.utcnow()
    
    await db.inventory.update_one({"_id": ObjectId(item_id)}, {"$set": update_data})
    updated = await db.inventory.find_one({"_id": ObjectId(item_id)})
    return doc_to_inventory(updated)

@api_router.delete("/inventory/{item_id}")
async def delete_inventory(item_id: str):
    try:
        result = await db.inventory.delete_one({"_id": ObjectId(item_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid item ID")
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Item not found")
    
    return {"message": "Item deleted successfully"}

# ============ SALES ============

@api_router.post("/sales", response_model=Sale)
async def create_sale(sale: SaleCreate):
    try:
        item = await db.inventory.find_one({"_id": ObjectId(sale.inventory_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid inventory ID")
    
    if not item:
        raise HTTPException(status_code=404, detail="Inventory item not found")
    
    if item['stock_quantity'] < sale.quantity:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    
    total_amount = item['selling_price'] * sale.quantity
    total_cost = item['cost_price'] * sale.quantity
    profit = total_amount - total_cost
    
    sale_dict = {
        'inventory_id': sale.inventory_id,
        'product_name': item['product_name'],
        'quantity': sale.quantity,
        'cost_price': item['cost_price'],
        'selling_price': item['selling_price'],
        'total_amount': total_amount,
        'profit': profit,
        'sale_date': datetime.utcnow(),
        'customer_name': sale.customer_name,
        'customer_id': sale.customer_id,
        'created_at': datetime.utcnow()
    }
    
    result = await db.sales.insert_one(sale_dict)
    
    # Update inventory stock
    new_stock = item['stock_quantity'] - sale.quantity
    await db.inventory.update_one(
        {"_id": ObjectId(sale.inventory_id)},
        {"$set": {"stock_quantity": new_stock, "updated_at": datetime.utcnow()}}
    )
    
    created = await db.sales.find_one({"_id": result.inserted_id})
    return doc_to_sale(created)

@api_router.get("/sales", response_model=List[Sale])
async def get_all_sales():
    sales = await db.sales.find().sort("sale_date", -1).to_list(10000)
    return [doc_to_sale(s) for s in sales]

@api_router.get("/customers/suggestions")
async def get_customer_suggestions(query: Optional[str] = Query(None)):
    """Get customer name suggestions from members database"""
    if not query or len(query) < 2:
        members = await db.members.find().limit(10).to_list(10)
    else:
        members = await db.members.find({
            "name": {"$regex": query, "$options": "i"}
        }).limit(10).to_list(10)
    
    return [{"id": str(m['_id']), "name": m['name'], "phone": m.get('phone', '')} for m in members]

# ============ SETTINGS ============

@api_router.get("/settings")
async def get_settings():
    settings = await db.settings.find_one({"type": "app"})
    if settings:
        return AppSettings(
            expiring_soon_days=settings.get('expiring_soon_days', 10),
            country_code=settings.get('country_code', '91'),
            gym_name=settings.get('gym_name', 'My Gym')
        )
    return AppSettings()

@api_router.post("/settings")
async def save_settings(settings: AppSettings):
    settings_dict = settings.dict()
    settings_dict['type'] = 'app'
    settings_dict['updated_at'] = datetime.utcnow()
    
    await db.settings.update_one(
        {"type": "app"},
        {"$set": settings_dict},
        upsert=True
    )
    return {"message": "Settings saved successfully"}

# Include router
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
