from fastapi import FastAPI, APIRouter, HTTPException, Query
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
class PaymentMode(str, Enum):
    CASH = "cash"
    ONLINE = "online"

class MemberStatus(str, Enum):
    ACTIVE = "active"
    EXPIRING = "expiring"
    EXPIRED = "expired"

# Helper function to generate member ID
def generate_member_id():
    return 'GYM' + ''.join(random.choices(string.digits, k=6))

# Helper function to calculate plan end date based on months
def calculate_end_date(start_date: datetime, months: int) -> datetime:
    return start_date + timedelta(days=months * 30)

# Helper function to determine member status based on plan dates
def get_member_status(plan_end_date: datetime, is_active: bool) -> MemberStatus:
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    days_until_expiry = (plan_end_date - today).days
    
    if days_until_expiry < 0:
        return MemberStatus.EXPIRED
    elif days_until_expiry <= 10:  # Within 10 days = expiring
        return MemberStatus.EXPIRING
    else:
        return MemberStatus.ACTIVE

# ============ MODELS ============

# Member Models
class MemberBase(BaseModel):
    name: str
    phone: str
    email: str
    joining_date: datetime
    subscription_months: int = 1
    plan_start_date: datetime
    total_amount: float
    amount_paid: float
    is_active: bool = True
    steam_bath_enabled: bool = False

class MemberCreate(MemberBase):
    pass

class MemberUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    joining_date: Optional[datetime] = None
    subscription_months: Optional[int] = None
    plan_start_date: Optional[datetime] = None
    total_amount: Optional[float] = None
    amount_paid: Optional[float] = None
    is_active: Optional[bool] = None
    steam_bath_enabled: Optional[bool] = None

class Member(MemberBase):
    id: str
    member_id: str
    plan_end_date: datetime
    pending_amount: float
    advance_amount: float
    status: MemberStatus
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
    payment_mode: PaymentMode
    payment_date: datetime
    notes: Optional[str] = None

class PaymentCreate(PaymentBase):
    pass

class Payment(PaymentBase):
    id: str
    created_at: datetime

# Staff Models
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

# Inventory Models
class InventoryBase(BaseModel):
    product_name: str
    category: str
    stock_quantity: int
    cost_price: float
    selling_price: float
    cover_price: float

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
class SaleBase(BaseModel):
    inventory_id: str
    product_name: str
    quantity: int
    cost_price: float
    selling_price: float
    total_amount: float
    profit: float
    sale_date: datetime
    customer_name: Optional[str] = None

class SaleCreate(BaseModel):
    inventory_id: str
    quantity: int
    customer_name: Optional[str] = None

class Sale(SaleBase):
    id: str
    created_at: datetime

# Dashboard Stats - Enhanced
class DashboardStats(BaseModel):
    total_members: int
    active_members: int
    inactive_members: int
    expiring_soon: int
    expired_members: int
    defaulters_with_dues: int
    total_staff: int
    total_outstanding: float
    total_advance: float
    total_inventory_value: float
    monthly_revenue: float

# Settings
class NotificationSettings(BaseModel):
    reminder_10_days: bool = True
    reminder_5_days: bool = True
    reminder_3_days: bool = True
    firebase_server_key: Optional[str] = None

# ============ HELPERS ============

def doc_to_member(doc: dict) -> Member:
    plan_end_date = doc.get('plan_end_date', calculate_end_date(doc['plan_start_date'], doc.get('subscription_months', 1)))
    is_active = doc.get('is_active', True)
    
    # Calculate status based on dates (regardless of is_active flag)
    status = get_member_status(plan_end_date, is_active)
    
    # Calculate pending and advance amounts
    total = doc.get('total_amount', 0)
    paid = doc.get('amount_paid', 0)
    diff = total - paid
    
    # If paid more than total, show advance; pending is 0
    if diff < 0:
        pending_amount = 0
        advance_amount = abs(diff)
    else:
        pending_amount = diff
        advance_amount = 0
    
    return Member(
        id=str(doc['_id']),
        member_id=doc.get('member_id', generate_member_id()),
        name=doc['name'],
        phone=doc['phone'],
        email=doc['email'],
        joining_date=doc['joining_date'],
        subscription_months=doc.get('subscription_months', 1),
        plan_start_date=doc['plan_start_date'],
        plan_end_date=plan_end_date,
        total_amount=total,
        amount_paid=paid,
        pending_amount=pending_amount,
        advance_amount=advance_amount,
        is_active=is_active,
        steam_bath_enabled=doc.get('steam_bath_enabled', False),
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
        created_at=doc.get('created_at', datetime.utcnow())
    )

def doc_to_payment(doc: dict) -> Payment:
    return Payment(
        id=str(doc['_id']),
        member_id=doc['member_id'],
        amount=doc['amount'],
        payment_mode=doc['payment_mode'],
        payment_date=doc['payment_date'],
        notes=doc.get('notes'),
        created_at=doc.get('created_at', datetime.utcnow())
    )

# ============ ENDPOINTS ============

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Gym Management API"}

# Dashboard Stats - Enhanced
@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats():
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    first_of_month = today.replace(day=1)
    
    # Get all members
    members = await db.members.find().to_list(10000)
    
    total_members = len(members)
    active_members = 0
    inactive_members = 0
    expiring_soon = 0
    expired_members = 0
    defaulters_with_dues = 0
    total_outstanding = 0
    total_advance = 0
    
    for doc in members:
        member = doc_to_member(doc)
        
        if member.is_active:
            active_members += 1
            if member.status == MemberStatus.EXPIRING:
                expiring_soon += 1
            elif member.status == MemberStatus.EXPIRED:
                expired_members += 1
        else:
            inactive_members += 1
        
        # Defaulters: only count if they have actual pending dues
        # Inactive members without dues should NOT be in defaulters
        if member.pending_amount > 0:
            defaulters_with_dues += 1
            total_outstanding += member.pending_amount
        
        total_advance += member.advance_amount
    
    # Get total staff
    total_staff = await db.staff.count_documents({})
    
    # Calculate inventory value
    inventory_items = await db.inventory.find().to_list(10000)
    total_inventory_value = sum(item['stock_quantity'] * item['cost_price'] for item in inventory_items)
    
    # Calculate monthly revenue from sales
    sales = await db.sales.find({
        'sale_date': {'$gte': first_of_month}
    }).to_list(10000)
    monthly_revenue = sum(sale['total_amount'] for sale in sales)
    
    # Add membership payments to monthly revenue
    payments = await db.payments.find({
        'payment_date': {'$gte': first_of_month}
    }).to_list(10000)
    monthly_revenue += sum(payment['amount'] for payment in payments)
    
    return DashboardStats(
        total_members=total_members,
        active_members=active_members,
        inactive_members=inactive_members,
        expiring_soon=expiring_soon,
        expired_members=expired_members,
        defaulters_with_dues=defaulters_with_dues,
        total_staff=total_staff,
        total_outstanding=total_outstanding,
        total_advance=total_advance,
        total_inventory_value=total_inventory_value,
        monthly_revenue=monthly_revenue
    )

# ============ MEMBER ENDPOINTS ============

@api_router.post("/members", response_model=Member)
async def create_member(member: MemberCreate):
    plan_end_date = calculate_end_date(member.plan_start_date, member.subscription_months)
    
    member_dict = member.dict()
    member_dict['member_id'] = generate_member_id()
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

@api_router.get("/members/search", response_model=List[Member])
async def search_members(
    query: Optional[str] = Query(None, description="Search by name, phone, or member ID"),
    is_active: Optional[bool] = Query(None),
    has_payment_due: Optional[bool] = Query(None),
    expiring_soon: Optional[bool] = Query(None),
    steam_bath_enabled: Optional[bool] = Query(None)
):
    members = await db.members.find().to_list(10000)
    results = []
    
    for doc in members:
        member = doc_to_member(doc)
        
        # Text search filter
        if query:
            query_lower = query.lower()
            if not (query_lower in member.name.lower() or 
                    query_lower in member.phone or 
                    query_lower in member.member_id.lower()):
                continue
        
        # Active filter
        if is_active is not None:
            if is_active != member.is_active:
                continue
        
        # Payment due filter (pending_amount > 0)
        if has_payment_due is not None:
            has_due = member.pending_amount > 0
            if has_payment_due != has_due:
                continue
        
        # Expiring soon filter (within 10 days)
        if expiring_soon is not None:
            is_expiring = member.status == MemberStatus.EXPIRING
            if expiring_soon != is_expiring:
                continue
        
        # Steam bath filter
        if steam_bath_enabled is not None:
            if steam_bath_enabled != member.steam_bath_enabled:
                continue
        
        results.append(member)
    
    return results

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
    
    # Recalculate end date if subscription months or start date changed
    if 'subscription_months' in update_data or 'plan_start_date' in update_data:
        months = update_data.get('subscription_months', existing.get('subscription_months', 1))
        plan_start_date = update_data.get('plan_start_date', existing['plan_start_date'])
        update_data['plan_end_date'] = calculate_end_date(plan_start_date, months)
    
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
    
    await db.members.update_one(
        {"_id": ObjectId(member_id)},
        {"$set": update_data}
    )
    
    updated = await db.members.find_one({"_id": ObjectId(member_id)})
    return doc_to_member(updated)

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
    return doc_to_member(updated)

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
    return doc_to_member(updated)

# Get defaulters - Only members with actual pending dues
@api_router.get("/defaulters", response_model=List[Member])
async def get_defaulters():
    members = await db.members.find().to_list(10000)
    defaulters = []
    
    for doc in members:
        member = doc_to_member(doc)
        # Only include if they have actual pending dues
        # Inactive members without dues should NOT appear here
        if member.pending_amount > 0:
            defaulters.append(member)
    
    return defaulters

# Get expiring members (within 10 days)
@api_router.get("/expiring", response_model=List[Member])
async def get_expiring_members():
    members = await db.members.find().to_list(10000)
    expiring = []
    
    for doc in members:
        member = doc_to_member(doc)
        if member.is_active and member.status == MemberStatus.EXPIRING:
            expiring.append(member)
    
    return expiring

# ============ PAYMENT ENDPOINTS ============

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
    
    result = await db.payments.insert_one(payment_dict)
    
    # Update member's amount_paid
    new_amount_paid = member.get('amount_paid', 0) + payment.amount
    await db.members.update_one(
        {"_id": ObjectId(payment.member_id)},
        {"$set": {"amount_paid": new_amount_paid, "updated_at": datetime.utcnow()}}
    )
    
    created = await db.payments.find_one({"_id": result.inserted_id})
    return doc_to_payment(created)

@api_router.get("/payments", response_model=List[Payment])
async def get_all_payments():
    payments = await db.payments.find().sort("payment_date", -1).to_list(10000)
    return [doc_to_payment(p) for p in payments]

@api_router.get("/payments/member/{member_id}", response_model=List[Payment])
async def get_member_payments(member_id: str):
    payments = await db.payments.find({"member_id": member_id}).sort("payment_date", -1).to_list(10000)
    return [doc_to_payment(p) for p in payments]

# ============ STAFF ENDPOINTS ============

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

# ============ INVENTORY ENDPOINTS ============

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

@api_router.get("/inventory/{item_id}", response_model=Inventory)
async def get_inventory_item(item_id: str):
    try:
        item = await db.inventory.find_one({"_id": ObjectId(item_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid item ID")
    
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    return doc_to_inventory(item)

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
    
    await db.inventory.update_one(
        {"_id": ObjectId(item_id)},
        {"$set": update_data}
    )
    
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

# ============ SALES ENDPOINTS ============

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
        'created_at': datetime.utcnow()
    }
    
    result = await db.sales.insert_one(sale_dict)
    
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

# Reports
class SalesReport(BaseModel):
    period: str
    total_sales: float
    total_cost: float
    total_profit: float
    total_transactions: int
    top_products: List[dict]

@api_router.get("/reports/monthly", response_model=SalesReport)
async def get_monthly_report(year: int = None, month: int = None):
    today = datetime.utcnow()
    if year is None:
        year = today.year
    if month is None:
        month = today.month
    
    start_date = datetime(year, month, 1)
    if month == 12:
        end_date = datetime(year + 1, 1, 1)
    else:
        end_date = datetime(year, month + 1, 1)
    
    sales = await db.sales.find({
        'sale_date': {'$gte': start_date, '$lt': end_date}
    }).to_list(10000)
    
    total_sales = sum(s['total_amount'] for s in sales)
    total_cost = sum(s['cost_price'] * s['quantity'] for s in sales)
    total_profit = sum(s['profit'] for s in sales)
    
    product_sales = {}
    for s in sales:
        name = s['product_name']
        if name not in product_sales:
            product_sales[name] = {'name': name, 'quantity': 0, 'revenue': 0}
        product_sales[name]['quantity'] += s['quantity']
        product_sales[name]['revenue'] += s['total_amount']
    
    top_products = sorted(product_sales.values(), key=lambda x: x['revenue'], reverse=True)[:5]
    
    return SalesReport(
        period=f"{year}-{month:02d}",
        total_sales=total_sales,
        total_cost=total_cost,
        total_profit=total_profit,
        total_transactions=len(sales),
        top_products=top_products
    )

@api_router.get("/reports/yearly", response_model=SalesReport)
async def get_yearly_report(year: int = None):
    today = datetime.utcnow()
    if year is None:
        year = today.year
    
    start_date = datetime(year, 1, 1)
    end_date = datetime(year + 1, 1, 1)
    
    sales = await db.sales.find({
        'sale_date': {'$gte': start_date, '$lt': end_date}
    }).to_list(10000)
    
    total_sales = sum(s['total_amount'] for s in sales)
    total_cost = sum(s['cost_price'] * s['quantity'] for s in sales)
    total_profit = sum(s['profit'] for s in sales)
    
    product_sales = {}
    for s in sales:
        name = s['product_name']
        if name not in product_sales:
            product_sales[name] = {'name': name, 'quantity': 0, 'revenue': 0}
        product_sales[name]['quantity'] += s['quantity']
        product_sales[name]['revenue'] += s['total_amount']
    
    top_products = sorted(product_sales.values(), key=lambda x: x['revenue'], reverse=True)[:5]
    
    return SalesReport(
        period=str(year),
        total_sales=total_sales,
        total_cost=total_cost,
        total_profit=total_profit,
        total_transactions=len(sales),
        top_products=top_products
    )

# Settings endpoints - Updated for 10, 5, 3 day reminders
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
            reminder_10_days=settings.get('reminder_10_days', True),
            reminder_5_days=settings.get('reminder_5_days', True),
            reminder_3_days=settings.get('reminder_3_days', True),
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
