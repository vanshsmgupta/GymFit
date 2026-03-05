#!/usr/bin/env python3
"""
Enhanced Backend API Test Suite for Gym Management App
Tests all enhanced APIs: dashboard, search, toggles, payments, inventory, sales, and reports
"""

import requests
import json
from datetime import datetime, timedelta
import uuid
import time

# Configuration - Using frontend env URL
BASE_URL = "https://gym-control-panel-1.preview.emergentagent.com/api"
TIMEOUT = 10

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    RESET = '\033[0m'

def log_info(message):
    print(f"{Colors.BLUE}[INFO]{Colors.RESET} {message}")

def log_success(message):
    print(f"{Colors.GREEN}[SUCCESS]{Colors.RESET} {message}")

def log_error(message):
    print(f"{Colors.RED}[ERROR]{Colors.RESET} {message}")

def log_warning(message):
    print(f"{Colors.YELLOW}[WARNING]{Colors.RESET} {message}")

class EnhancedGymTester:
    def __init__(self):
        self.created_member_ids = []
        self.created_staff_ids = []
        self.created_inventory_ids = []
        self.created_payment_ids = []
        self.created_sale_ids = []
        self.test_results = {
            "enhanced_dashboard": False,
            "member_search": False,
            "member_toggles": False,
            "payments_crud": False,
            "inventory_crud": False,
            "sales_crud": False,
            "monthly_reports": False,
            "yearly_reports": False
        }
        
    def generate_test_member(self):
        """Generate realistic test member data for enhanced tests"""
        unique_id = str(uuid.uuid4())[:8]
        return {
            "name": f"Alex Johnson {unique_id}",
            "phone": f"9876{unique_id[:6]}",
            "email": f"alex.johnson.{unique_id}@fitnessworld.com",
            "joining_date": datetime.now().isoformat(),
            "subscription_months": 3,
            "plan_start_date": datetime.now().isoformat(),
            "total_amount": 150.0,
            "amount_paid": 100.0,
            "is_active": True,
            "steam_bath_enabled": False
        }
    
    def generate_test_staff(self):
        """Generate realistic test staff data"""
        unique_id = str(uuid.uuid4())[:8]
        return {
            "name": f"Mike Wilson {unique_id}",
            "phone": f"555{unique_id[:7]}",
            "email": f"mike.wilson.{unique_id}@fitnessworld.com",
            "role": "Fitness Instructor",
            "joining_date": datetime.now().isoformat(),
            "salary": 2800.0
        }

    def generate_test_inventory(self):
        """Generate realistic test inventory item"""
        unique_id = str(uuid.uuid4())[:6]
        return {
            "product_name": f"Protein Powder {unique_id}",
            "category": "protein",
            "stock_quantity": 25,
            "cost_price": 45.0,
            "selling_price": 65.0,
            "cover_price": 80.0
        }

    def test_enhanced_dashboard(self):
        """Test enhanced dashboard with all required metrics"""
        log_info("Testing Enhanced Dashboard API...")
        
        try:
            response = requests.get(f"{BASE_URL}/dashboard", timeout=TIMEOUT)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = [
                    'total_members', 'active_members', 'expiring_members', 
                    'defaulters', 'total_staff', 'total_outstanding', 
                    'total_inventory_value', 'monthly_revenue'
                ]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    log_error(f"Enhanced Dashboard missing fields: {missing_fields}")
                    return False
                
                # Validate data types
                for field in required_fields:
                    if not isinstance(data[field], (int, float)):
                        log_error(f"Dashboard field '{field}' should be numeric, got {type(data[field])}")
                        return False
                
                log_success(f"Enhanced Dashboard API working - Full Stats: {json.dumps(data, indent=2)}")
                self.test_results["enhanced_dashboard"] = True
                return True
            else:
                log_error(f"Enhanced Dashboard API failed with status {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            log_error(f"Enhanced Dashboard API test failed: {str(e)}")
            return False

    def test_member_search(self):
        """Test member search with all query parameters"""
        log_info("Testing Member Search API...")
        
        try:
            # First create test members
            member1_data = self.generate_test_member()
            member1_data["name"] = "Search Test Member 1"
            member1_data["steam_bath_enabled"] = True
            member1_data["is_active"] = True
            
            member2_data = self.generate_test_member()
            member2_data["name"] = "Search Test Member 2"
            member2_data["steam_bath_enabled"] = False
            member2_data["is_active"] = False
            member2_data["total_amount"] = 200.0
            member2_data["amount_paid"] = 50.0  # Has payment due
            
            # Create members
            response1 = requests.post(f"{BASE_URL}/members", json=member1_data, timeout=TIMEOUT)
            response2 = requests.post(f"{BASE_URL}/members", json=member2_data, timeout=TIMEOUT)
            
            if response1.status_code != 200 or response2.status_code != 200:
                log_error("Failed to create test members for search")
                return False
            
            member1 = response1.json()
            member2 = response2.json()
            self.created_member_ids.extend([member1["id"], member2["id"]])
            
            # Test 1: Search by name query
            response = requests.get(f"{BASE_URL}/members/search?query=Search Test", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Search by name failed: {response.status_code} - {response.text}")
                return False
            
            search_results = response.json()
            if len(search_results) < 2:
                log_error(f"Search by name should return 2 results, got {len(search_results)}")
                return False
            
            log_success(f"Search by name query working - Found {len(search_results)} results")
            
            # Test 2: Search by active status
            response = requests.get(f"{BASE_URL}/members/search?is_active=true", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Search by active status failed: {response.status_code} - {response.text}")
                return False
            
            active_results = response.json()
            log_success(f"Search by active status working - Found {len(active_results)} active members")
            
            # Test 3: Search with payment due filter
            response = requests.get(f"{BASE_URL}/members/search?has_payment_due=true", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Search by payment due failed: {response.status_code} - {response.text}")
                return False
            
            due_results = response.json()
            log_success(f"Search by payment due working - Found {len(due_results)} members with dues")
            
            # Test 4: Search by steam bath enabled
            response = requests.get(f"{BASE_URL}/members/search?steam_bath_enabled=true", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Search by steam bath failed: {response.status_code} - {response.text}")
                return False
            
            steam_results = response.json()
            log_success(f"Search by steam bath working - Found {len(steam_results)} members with steam access")
            
            # Test 5: Combined search
            response = requests.get(f"{BASE_URL}/members/search?query=Search&is_active=true&steam_bath_enabled=true", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Combined search failed: {response.status_code} - {response.text}")
                return False
            
            combined_results = response.json()
            log_success(f"Combined search working - Found {len(combined_results)} matching members")
            
            self.test_results["member_search"] = True
            return True
            
        except Exception as e:
            log_error(f"Member search test failed: {str(e)}")
            return False

    def test_member_toggles(self):
        """Test member toggle operations (active status and steam bath)"""
        log_info("Testing Member Toggle Operations...")
        
        try:
            # Create a test member
            member_data = self.generate_test_member()
            response = requests.post(f"{BASE_URL}/members", json=member_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Failed to create member for toggle test: {response.text}")
                return False
            
            member = response.json()
            member_id = member["id"]
            self.created_member_ids.append(member_id)
            
            original_active_status = member["is_active"]
            original_steam_status = member["steam_bath_enabled"]
            
            # Test 1: Toggle active status
            response = requests.patch(f"{BASE_URL}/members/{member_id}/toggle-active", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Toggle active status failed: {response.status_code} - {response.text}")
                return False
            
            updated_member = response.json()
            if updated_member["is_active"] == original_active_status:
                log_error(f"Active status not toggled. Still: {updated_member['is_active']}")
                return False
            
            log_success(f"Active status toggled: {original_active_status} → {updated_member['is_active']}")
            
            # Test 2: Toggle steam bath access
            response = requests.patch(f"{BASE_URL}/members/{member_id}/toggle-steam", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Toggle steam bath failed: {response.status_code} - {response.text}")
                return False
            
            updated_member = response.json()
            if updated_member["steam_bath_enabled"] == original_steam_status:
                log_error(f"Steam bath status not toggled. Still: {updated_member['steam_bath_enabled']}")
                return False
            
            log_success(f"Steam bath toggled: {original_steam_status} → {updated_member['steam_bath_enabled']}")
            
            # Test 3: Toggle back to verify it works both ways
            response = requests.patch(f"{BASE_URL}/members/{member_id}/toggle-active", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Second active toggle failed: {response.status_code} - {response.text}")
                return False
            
            final_member = response.json()
            if final_member["is_active"] != original_active_status:
                log_error(f"Active status not returned to original. Expected: {original_active_status}, Got: {final_member['is_active']}")
                return False
            
            log_success("Toggle operations working in both directions")
            
            self.test_results["member_toggles"] = True
            return True
            
        except Exception as e:
            log_error(f"Member toggles test failed: {str(e)}")
            return False

    def test_payments_crud(self):
        """Test payment CRUD operations"""
        log_info("Testing Payments CRUD Operations...")
        
        try:
            # First create a test member
            member_data = self.generate_test_member()
            response = requests.post(f"{BASE_URL}/members", json=member_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Failed to create member for payment test: {response.text}")
                return False
            
            member = response.json()
            member_id = member["id"]
            self.created_member_ids.append(member_id)
            
            # Test 1: Create payment
            payment_data = {
                "member_id": member_id,
                "amount": 75.0,
                "payment_mode": "cash",
                "payment_date": datetime.now().isoformat(),
                "notes": "Monthly membership fee - cash payment"
            }
            
            response = requests.post(f"{BASE_URL}/payments", json=payment_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Create payment failed: {response.status_code} - {response.text}")
                return False
            
            payment = response.json()
            if not payment.get("id"):
                log_error(f"Payment creation didn't return ID: {payment}")
                return False
            
            log_success(f"Payment created successfully: {payment['amount']} ({payment['payment_mode']})")
            
            # Test 2: Create online payment
            online_payment_data = {
                "member_id": member_id,
                "amount": 50.0,
                "payment_mode": "online",
                "payment_date": datetime.now().isoformat(),
                "notes": "Additional fee - online payment"
            }
            
            response = requests.post(f"{BASE_URL}/payments", json=online_payment_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Create online payment failed: {response.status_code} - {response.text}")
                return False
            
            online_payment = response.json()
            log_success(f"Online payment created: {online_payment['amount']} ({online_payment['payment_mode']})")
            
            # Test 3: Get all payments
            response = requests.get(f"{BASE_URL}/payments", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get all payments failed: {response.status_code} - {response.text}")
                return False
            
            all_payments = response.json()
            if not isinstance(all_payments, list):
                log_error(f"Get all payments should return list, got {type(all_payments)}")
                return False
            
            log_success(f"Retrieved {len(all_payments)} total payments")
            
            # Test 4: Get member's payment history
            response = requests.get(f"{BASE_URL}/payments/member/{member_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get member payments failed: {response.status_code} - {response.text}")
                return False
            
            member_payments = response.json()
            if len(member_payments) < 2:
                log_error(f"Member should have 2 payments, got {len(member_payments)}")
                return False
            
            log_success(f"Retrieved {len(member_payments)} payments for member {member_id}")
            
            # Verify payment modes are correct
            payment_modes = [p["payment_mode"] for p in member_payments]
            if "cash" not in payment_modes or "online" not in payment_modes:
                log_error(f"Payment modes incorrect. Expected both cash and online, got: {payment_modes}")
                return False
            
            log_success("Payment modes correctly recorded: cash and online")
            
            self.test_results["payments_crud"] = True
            return True
            
        except Exception as e:
            log_error(f"Payments CRUD test failed: {str(e)}")
            return False

    def test_inventory_crud(self):
        """Test inventory CRUD operations"""
        log_info("Testing Inventory CRUD Operations...")
        
        try:
            # Test 1: Create inventory item
            inventory_data = self.generate_test_inventory()
            response = requests.post(f"{BASE_URL}/inventory", json=inventory_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Create inventory failed: {response.status_code} - {response.text}")
                return False
            
            item = response.json()
            item_id = item.get("id")
            if not item_id:
                log_error(f"Inventory creation didn't return ID: {item}")
                return False
            
            self.created_inventory_ids.append(item_id)
            log_success(f"Inventory item created: {item['product_name']} (Stock: {item['stock_quantity']})")
            
            # Test 2: Get all inventory items
            response = requests.get(f"{BASE_URL}/inventory", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get all inventory failed: {response.status_code} - {response.text}")
                return False
            
            all_items = response.json()
            if not isinstance(all_items, list):
                log_error(f"Get all inventory should return list, got {type(all_items)}")
                return False
            
            log_success(f"Retrieved {len(all_items)} inventory items")
            
            # Test 3: Get single inventory item
            response = requests.get(f"{BASE_URL}/inventory/{item_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get single inventory failed: {response.status_code} - {response.text}")
                return False
            
            single_item = response.json()
            if single_item["id"] != item_id:
                log_error(f"Retrieved item ID mismatch. Expected: {item_id}, Got: {single_item['id']}")
                return False
            
            log_success(f"Retrieved single inventory item: {single_item['product_name']}")
            
            # Test 4: Update inventory item
            update_data = {
                "product_name": "Updated Protein Powder XL",
                "stock_quantity": 30,
                "selling_price": 70.0
            }
            
            response = requests.put(f"{BASE_URL}/inventory/{item_id}", json=update_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Update inventory failed: {response.status_code} - {response.text}")
                return False
            
            updated_item = response.json()
            if updated_item["product_name"] != update_data["product_name"]:
                log_error(f"Inventory update failed. Name not updated: {updated_item['product_name']}")
                return False
            
            if updated_item["stock_quantity"] != update_data["stock_quantity"]:
                log_error(f"Inventory stock not updated: {updated_item['stock_quantity']}")
                return False
            
            log_success(f"Inventory updated: {updated_item['product_name']} (Stock: {updated_item['stock_quantity']})")
            
            # Test 5: Delete inventory item
            response = requests.delete(f"{BASE_URL}/inventory/{item_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Delete inventory failed: {response.status_code} - {response.text}")
                return False
            
            delete_result = response.json()
            if "deleted successfully" not in delete_result.get("message", "").lower():
                log_error(f"Delete inventory unexpected response: {delete_result}")
                return False
            
            log_success("Inventory item deleted successfully")
            self.created_inventory_ids.remove(item_id)
            
            self.test_results["inventory_crud"] = True
            return True
            
        except Exception as e:
            log_error(f"Inventory CRUD test failed: {str(e)}")
            return False

    def test_sales_crud(self):
        """Test sales CRUD operations"""
        log_info("Testing Sales CRUD Operations...")
        
        try:
            # First create an inventory item for sales
            inventory_data = self.generate_test_inventory()
            inventory_data["stock_quantity"] = 50  # Ensure enough stock
            response = requests.post(f"{BASE_URL}/inventory", json=inventory_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Failed to create inventory for sales test: {response.text}")
                return False
            
            inventory_item = response.json()
            inventory_id = inventory_item["id"]
            self.created_inventory_ids.append(inventory_id)
            
            # Test 1: Create sale
            sale_data = {
                "inventory_id": inventory_id,
                "quantity": 3,
                "customer_name": "James Miller"
            }
            
            response = requests.post(f"{BASE_URL}/sales", json=sale_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Create sale failed: {response.status_code} - {response.text}")
                return False
            
            sale = response.json()
            if not sale.get("id"):
                log_error(f"Sale creation didn't return ID: {sale}")
                return False
            
            # Verify auto-calculated values
            expected_total = inventory_item["selling_price"] * sale_data["quantity"]
            expected_cost = inventory_item["cost_price"] * sale_data["quantity"]
            expected_profit = expected_total - expected_cost
            
            if sale["total_amount"] != expected_total:
                log_error(f"Sale total incorrect. Expected: {expected_total}, Got: {sale['total_amount']}")
                return False
            
            if sale["profit"] != expected_profit:
                log_error(f"Sale profit incorrect. Expected: {expected_profit}, Got: {sale['profit']}")
                return False
            
            log_success(f"Sale created: {sale['product_name']} x{sale['quantity']} = ${sale['total_amount']} (Profit: ${sale['profit']})")
            
            # Test 2: Verify stock was reduced
            response = requests.get(f"{BASE_URL}/inventory/{inventory_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Failed to check updated inventory stock: {response.text}")
                return False
            
            updated_inventory = response.json()
            expected_stock = inventory_item["stock_quantity"] - sale_data["quantity"]
            if updated_inventory["stock_quantity"] != expected_stock:
                log_error(f"Stock not properly reduced. Expected: {expected_stock}, Got: {updated_inventory['stock_quantity']}")
                return False
            
            log_success(f"Inventory stock correctly reduced: {inventory_item['stock_quantity']} → {updated_inventory['stock_quantity']}")
            
            # Test 3: Create another sale
            sale_data2 = {
                "inventory_id": inventory_id,
                "quantity": 2,
                "customer_name": "Lisa Davis"
            }
            
            response = requests.post(f"{BASE_URL}/sales", json=sale_data2, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Create second sale failed: {response.status_code} - {response.text}")
                return False
            
            sale2 = response.json()
            log_success(f"Second sale created: {sale2['customer_name']} - ${sale2['total_amount']}")
            
            # Test 4: Get all sales
            response = requests.get(f"{BASE_URL}/sales", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get all sales failed: {response.status_code} - {response.text}")
                return False
            
            all_sales = response.json()
            if not isinstance(all_sales, list):
                log_error(f"Get all sales should return list, got {type(all_sales)}")
                return False
            
            # Find our sales in the list
            our_sales = [s for s in all_sales if s["inventory_id"] == inventory_id]
            if len(our_sales) < 2:
                log_error(f"Should find 2 sales for our inventory item, found {len(our_sales)}")
                return False
            
            log_success(f"Retrieved {len(all_sales)} total sales ({len(our_sales)} for our test product)")
            
            # Test 5: Test insufficient stock scenario
            insufficient_sale = {
                "inventory_id": inventory_id,
                "quantity": 1000,  # Way more than available stock
                "customer_name": "Test Customer"
            }
            
            response = requests.post(f"{BASE_URL}/sales", json=insufficient_sale, timeout=TIMEOUT)
            if response.status_code == 200:
                log_error("Sale with insufficient stock should have failed but succeeded")
                return False
            
            if response.status_code != 400:
                log_error(f"Insufficient stock should return 400, got {response.status_code}")
                return False
            
            log_success("Insufficient stock properly handled with error response")
            
            self.test_results["sales_crud"] = True
            return True
            
        except Exception as e:
            log_error(f"Sales CRUD test failed: {str(e)}")
            return False

    def test_monthly_reports(self):
        """Test monthly sales reports"""
        log_info("Testing Monthly Reports API...")
        
        try:
            # Test current month report (default)
            response = requests.get(f"{BASE_URL}/reports/monthly", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Monthly report failed: {response.status_code} - {response.text}")
                return False
            
            report = response.json()
            required_fields = ["period", "total_sales", "total_cost", "total_profit", "total_transactions", "top_products"]
            missing_fields = [field for field in required_fields if field not in report]
            
            if missing_fields:
                log_error(f"Monthly report missing fields: {missing_fields}")
                return False
            
            # Validate data types
            numeric_fields = ["total_sales", "total_cost", "total_profit", "total_transactions"]
            for field in numeric_fields:
                if not isinstance(report[field], (int, float)):
                    log_error(f"Monthly report field '{field}' should be numeric, got {type(report[field])}")
                    return False
            
            if not isinstance(report["top_products"], list):
                log_error(f"Monthly report 'top_products' should be list, got {type(report['top_products'])}")
                return False
            
            log_success(f"Monthly report working - Period: {report['period']}, Sales: ${report['total_sales']}, Profit: ${report['total_profit']}")
            
            # Test specific month/year
            current_date = datetime.now()
            response = requests.get(f"{BASE_URL}/reports/monthly?year={current_date.year}&month={current_date.month}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Specific month report failed: {response.status_code} - {response.text}")
                return False
            
            specific_report = response.json()
            expected_period = f"{current_date.year}-{current_date.month:02d}"
            if specific_report["period"] != expected_period:
                log_error(f"Specific month report period incorrect. Expected: {expected_period}, Got: {specific_report['period']}")
                return False
            
            log_success(f"Specific month report working - Period: {specific_report['period']}")
            
            self.test_results["monthly_reports"] = True
            return True
            
        except Exception as e:
            log_error(f"Monthly reports test failed: {str(e)}")
            return False

    def test_yearly_reports(self):
        """Test yearly sales reports"""
        log_info("Testing Yearly Reports API...")
        
        try:
            # Test current year report (default)
            response = requests.get(f"{BASE_URL}/reports/yearly", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Yearly report failed: {response.status_code} - {response.text}")
                return False
            
            report = response.json()
            required_fields = ["period", "total_sales", "total_cost", "total_profit", "total_transactions", "top_products"]
            missing_fields = [field for field in required_fields if field not in report]
            
            if missing_fields:
                log_error(f"Yearly report missing fields: {missing_fields}")
                return False
            
            # Validate data types
            numeric_fields = ["total_sales", "total_cost", "total_profit", "total_transactions"]
            for field in numeric_fields:
                if not isinstance(report[field], (int, float)):
                    log_error(f"Yearly report field '{field}' should be numeric, got {type(report[field])}")
                    return False
            
            if not isinstance(report["top_products"], list):
                log_error(f"Yearly report 'top_products' should be list, got {type(report['top_products'])}")
                return False
            
            log_success(f"Yearly report working - Period: {report['period']}, Sales: ${report['total_sales']}, Profit: ${report['total_profit']}")
            
            # Test specific year
            current_year = datetime.now().year
            response = requests.get(f"{BASE_URL}/reports/yearly?year={current_year}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Specific year report failed: {response.status_code} - {response.text}")
                return False
            
            specific_report = response.json()
            if specific_report["period"] != str(current_year):
                log_error(f"Specific year report period incorrect. Expected: {current_year}, Got: {specific_report['period']}")
                return False
            
            log_success(f"Specific year report working - Period: {specific_report['period']}")
            
            # Test previous year
            prev_year = current_year - 1
            response = requests.get(f"{BASE_URL}/reports/yearly?year={prev_year}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Previous year report failed: {response.status_code} - {response.text}")
                return False
            
            prev_report = response.json()
            if prev_report["period"] != str(prev_year):
                log_error(f"Previous year report period incorrect. Expected: {prev_year}, Got: {prev_report['period']}")
                return False
            
            log_success(f"Previous year report working - Period: {prev_report['period']}")
            
            self.test_results["yearly_reports"] = True
            return True
            
        except Exception as e:
            log_error(f"Yearly reports test failed: {str(e)}")
            return False

    def cleanup(self):
        """Clean up all created test data"""
        log_info("Cleaning up test data...")
        
        # Delete created members
        for member_id in self.created_member_ids:
            try:
                requests.delete(f"{BASE_URL}/members/{member_id}", timeout=TIMEOUT)
                log_success(f"Cleaned up member: {member_id}")
            except Exception as e:
                log_warning(f"Failed to cleanup member {member_id}: {str(e)}")
        
        # Delete created staff
        for staff_id in self.created_staff_ids:
            try:
                requests.delete(f"{BASE_URL}/staff/{staff_id}", timeout=TIMEOUT)
                log_success(f"Cleaned up staff: {staff_id}")
            except Exception as e:
                log_warning(f"Failed to cleanup staff {staff_id}: {str(e)}")
        
        # Delete created inventory
        for inventory_id in self.created_inventory_ids:
            try:
                requests.delete(f"{BASE_URL}/inventory/{inventory_id}", timeout=TIMEOUT)
                log_success(f"Cleaned up inventory: {inventory_id}")
            except Exception as e:
                log_warning(f"Failed to cleanup inventory {inventory_id}: {str(e)}")

    def run_all_tests(self):
        """Run all enhanced backend API tests"""
        print(f"{Colors.BLUE}=== Enhanced Gym Management Backend API Tests ==={Colors.RESET}")
        print(f"Base URL: {BASE_URL}")
        print(f"Testing enhanced features: dashboard, search, toggles, payments, inventory, sales, reports")
        print()
        
        try:
            # Test each enhanced API endpoint
            self.test_enhanced_dashboard()
            print()
            
            self.test_member_search()
            print()
            
            self.test_member_toggles()
            print()
            
            self.test_payments_crud()
            print()
            
            self.test_inventory_crud()
            print()
            
            self.test_sales_crud()
            print()
            
            self.test_monthly_reports()
            print()
            
            self.test_yearly_reports()
            print()
            
        finally:
            # Always cleanup
            self.cleanup()
            print()
        
        # Print summary
        print(f"{Colors.BLUE}=== ENHANCED TESTS SUMMARY ==={Colors.RESET}")
        passed_tests = sum(1 for result in self.test_results.values() if result)
        total_tests = len(self.test_results)
        
        for test_name, result in self.test_results.items():
            status = f"{Colors.GREEN}PASS{Colors.RESET}" if result else f"{Colors.RED}FAIL{Colors.RESET}"
            print(f"  {test_name}: {status}")
        
        print()
        print(f"Overall: {passed_tests}/{total_tests} enhanced tests passed")
        
        if passed_tests == total_tests:
            print(f"{Colors.GREEN}🎉 All enhanced backend API tests passed!{Colors.RESET}")
            return True
        else:
            print(f"{Colors.RED}❌ Some enhanced tests failed. Check logs above.{Colors.RESET}")
            return False

if __name__ == "__main__":
    tester = EnhancedGymTester()
    success = tester.run_all_tests()
    exit(0 if success else 1)