#!/usr/bin/env python3
"""
Gym Management App Backend API Testing Suite
Testing backend endpoints for the current focus areas:
- Dashboard Stats API 
- Financial Overview API
- Member Search with filters
- Customer Suggestions
- Inventory operations
- Sales operations
"""

import requests
import json
from datetime import datetime, timedelta
import random
import string

# Backend URL from environment
BASE_URL = "https://gym-control-panel-1.preview.emergentagent.com/api"

class GymAPITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.test_member_id = None
        self.test_inventory_id = None
        
    def log_test(self, test_name, status, details=""):
        """Log test results"""
        status_icon = "✅" if status == "PASS" else "❌"
        print(f"\n{status_icon} {test_name}")
        if details:
            print(f"   Details: {details}")
    
    def generate_test_data(self):
        """Generate realistic test data"""
        suffix = ''.join(random.choices(string.digits, k=4))
        return {
            'member_name': f'Rajesh Kumar {suffix}',
            'phone': f'98{random.randint(10000000, 99999999)}',
            'product_name': f'Protein Powder {suffix}',
            'customer_name': f'Amit Sharma {suffix}'
        }
    
    def test_dashboard_stats(self):
        """Test GET /api/dashboard - Dashboard Statistics"""
        try:
            response = self.session.get(f"{self.base_url}/dashboard")
            
            if response.status_code != 200:
                self.log_test("Dashboard Stats", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
            data = response.json()
            
            # Check required fields from review request
            required_fields = [
                'total_members', 'active_members', 'inactive_members', 
                'expiring_soon', 'expired_members', 'members_with_dues', 'total_staff'
            ]
            
            for field in required_fields:
                if field not in data:
                    self.log_test("Dashboard Stats", "FAIL", f"Missing required field: {field}")
                    return False
            
            # Verify data types
            for field in required_fields:
                if not isinstance(data[field], int):
                    self.log_test("Dashboard Stats", "FAIL", f"Field {field} should be integer, got {type(data[field])}")
                    return False
            
            self.log_test("Dashboard Stats", "PASS", f"All required fields present: {list(data.keys())}")
            return True
            
        except Exception as e:
            self.log_test("Dashboard Stats", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_financial_overview(self):
        """Test GET /api/financial?month=3&year=2026 - Financial Overview"""
        try:
            # Test with specific month/year as mentioned in review request
            response = self.session.get(f"{self.base_url}/financial?month=3&year=2026")
            
            if response.status_code != 200:
                self.log_test("Financial Overview", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
                
            data = response.json()
            
            # Check required fields from review request
            required_fields = ['total_amount_received', 'total_due_amount', 'month', 'year']
            
            for field in required_fields:
                if field not in data:
                    self.log_test("Financial Overview", "FAIL", f"Missing required field: {field}")
                    return False
            
            # Verify month/year parameters
            if data['month'] != 3 or data['year'] != 2026:
                self.log_test("Financial Overview", "FAIL", f"Month/Year mismatch: got month={data['month']}, year={data['year']}")
                return False
            
            self.log_test("Financial Overview", "PASS", f"Month: {data['month']}, Year: {data['year']}, Received: {data['total_amount_received']}, Due: {data['total_due_amount']}")
            return True
            
        except Exception as e:
            self.log_test("Financial Overview", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_members_api(self):
        """Test GET /api/members with various filters"""
        try:
            # Test basic members list
            response = self.session.get(f"{self.base_url}/members")
            if response.status_code != 200:
                self.log_test("Members API (Basic)", "FAIL", f"Status: {response.status_code}")
                return False
            
            members = response.json()
            
            # Test with status=active filter
            response = self.session.get(f"{self.base_url}/members?status=active")
            if response.status_code != 200:
                self.log_test("Members API (Active Filter)", "FAIL", f"Status: {response.status_code}")
                return False
            
            # Test with has_dues=true filter  
            response = self.session.get(f"{self.base_url}/members?has_dues=true")
            if response.status_code != 200:
                self.log_test("Members API (Dues Filter)", "FAIL", f"Status: {response.status_code}")
                return False
                
            # Check for WhatsApp link fields in members (if any exist)
            if members and len(members) > 0:
                member = members[0]
                if 'whatsapp_link_due' in member and 'whatsapp_link_expiry' in member:
                    self.log_test("Members API WhatsApp Links", "PASS", "WhatsApp link fields present")
                else:
                    self.log_test("Members API WhatsApp Links", "FAIL", "WhatsApp link fields missing")
                    return False
            
            self.log_test("Members API", "PASS", f"All filters working, {len(members)} members found")
            return True
            
        except Exception as e:
            self.log_test("Members API", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_member_search(self):
        """Test GET /api/members/search with query parameters"""
        try:
            # Test search with query and status
            response = self.session.get(f"{self.base_url}/members/search?query=test&status=active")
            
            if response.status_code != 200:
                self.log_test("Member Search", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            search_results = response.json()
            
            # Test various filter combinations
            test_params = [
                "query=raj",
                "status=active", 
                "has_dues=true",
                "steam_bath=false",
                "query=test&status=active&has_dues=true"
            ]
            
            for params in test_params:
                response = self.session.get(f"{self.base_url}/members/search?{params}")
                if response.status_code != 200:
                    self.log_test("Member Search", "FAIL", f"Failed with params: {params}")
                    return False
            
            self.log_test("Member Search", "PASS", f"All filter combinations working, found {len(search_results)} results")
            return True
            
        except Exception as e:
            self.log_test("Member Search", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_customer_suggestions(self):
        """Test GET /api/customers/suggestions for auto-complete"""
        try:
            # Test customer suggestions with query
            response = self.session.get(f"{self.base_url}/customers/suggestions?query=test")
            
            if response.status_code != 200:
                self.log_test("Customer Suggestions", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            suggestions = response.json()
            
            # Test without query (should return some default suggestions)
            response = self.session.get(f"{self.base_url}/customers/suggestions")
            if response.status_code != 200:
                self.log_test("Customer Suggestions (No Query)", "FAIL", f"Status: {response.status_code}")
                return False
            
            # Verify suggestion structure
            if suggestions and len(suggestions) > 0:
                suggestion = suggestions[0]
                if not all(key in suggestion for key in ['id', 'name']):
                    self.log_test("Customer Suggestions", "FAIL", "Missing required fields in suggestions")
                    return False
            
            self.log_test("Customer Suggestions", "PASS", f"Auto-complete working, {len(suggestions)} suggestions found")
            return True
            
        except Exception as e:
            self.log_test("Customer Suggestions", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_inventory_operations(self):
        """Test GET /api/inventory and POST /api/inventory"""
        try:
            # Test GET inventory
            response = self.session.get(f"{self.base_url}/inventory")
            
            if response.status_code != 200:
                self.log_test("Inventory GET", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            inventory_items = response.json()
            
            # Test POST inventory (create new item)
            test_data = self.generate_test_data()
            new_item = {
                "product_name": test_data['product_name'],
                "category": "Supplements",
                "stock_quantity": 50,
                "cost_price": 800.0,
                "selling_price": 1200.0,
                "cover_price": 1500.0
            }
            
            response = self.session.post(f"{self.base_url}/inventory", json=new_item)
            
            if response.status_code != 200:
                self.log_test("Inventory POST", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            created_item = response.json()
            self.test_inventory_id = created_item['id']
            
            # Verify all required fields are present
            required_fields = ['id', 'product_name', 'category', 'stock_quantity', 'cost_price', 'selling_price', 'cover_price']
            for field in required_fields:
                if field not in created_item:
                    self.log_test("Inventory POST", "FAIL", f"Missing field: {field}")
                    return False
            
            self.log_test("Inventory Operations", "PASS", f"GET and POST working, created item: {created_item['product_name']}")
            return True
            
        except Exception as e:
            self.log_test("Inventory Operations", "FAIL", f"Exception: {str(e)}")
            return False
    
    def test_sales_operations(self):
        """Test POST /api/sales with stock deduction"""
        try:
            # First ensure we have an inventory item to sell
            if not self.test_inventory_id:
                # Create a test inventory item first
                if not self.test_inventory_operations():
                    self.log_test("Sales Operations", "FAIL", "No inventory item available for sale")
                    return False
            
            # Test POST sales
            test_data = self.generate_test_data()
            sale_data = {
                "inventory_id": self.test_inventory_id,
                "quantity": 2,
                "customer_name": test_data['customer_name']
            }
            
            response = self.session.post(f"{self.base_url}/sales", json=sale_data)
            
            if response.status_code != 200:
                self.log_test("Sales POST", "FAIL", f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            sale = response.json()
            
            # Verify sale fields
            required_fields = ['id', 'inventory_id', 'product_name', 'quantity', 'cost_price', 'selling_price', 'total_amount', 'profit']
            for field in required_fields:
                if field not in sale:
                    self.log_test("Sales POST", "FAIL", f"Missing field: {field}")
                    return False
            
            # Verify calculations
            expected_total = sale['selling_price'] * sale['quantity']
            expected_profit = expected_total - (sale['cost_price'] * sale['quantity'])
            
            if abs(sale['total_amount'] - expected_total) > 0.01:
                self.log_test("Sales POST", "FAIL", f"Total amount calculation error: expected {expected_total}, got {sale['total_amount']}")
                return False
            
            if abs(sale['profit'] - expected_profit) > 0.01:
                self.log_test("Sales POST", "FAIL", f"Profit calculation error: expected {expected_profit}, got {sale['profit']}")
                return False
            
            self.log_test("Sales Operations", "PASS", f"Sale created: {sale['product_name']}, Quantity: {sale['quantity']}, Profit: {sale['profit']}")
            return True
            
        except Exception as e:
            self.log_test("Sales Operations", "FAIL", f"Exception: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("🧪 STARTING GYM MANAGEMENT BACKEND API TESTS")
        print(f"🌐 Backend URL: {self.base_url}")
        print("=" * 60)
        
        test_results = {}
        
        # Test all endpoints mentioned in review request
        test_results['dashboard_stats'] = self.test_dashboard_stats()
        test_results['financial_overview'] = self.test_financial_overview()
        test_results['members_api'] = self.test_members_api()
        test_results['member_search'] = self.test_member_search()
        test_results['customer_suggestions'] = self.test_customer_suggestions()
        test_results['inventory_operations'] = self.test_inventory_operations()
        test_results['sales_operations'] = self.test_sales_operations()
        
        # Summary
        print("\n" + "=" * 60)
        print("📋 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in test_results.values() if result)
        total = len(test_results)
        
        for test_name, result in test_results.items():
            status = "✅ PASS" if result else "❌ FAIL"
            print(f"{status} {test_name.replace('_', ' ').title()}")
        
        print(f"\n🎯 OVERALL RESULT: {passed}/{total} tests passed")
        
        if passed == total:
            print("🎉 ALL TESTS PASSED! Backend APIs are working correctly.")
        else:
            print("⚠️  SOME TESTS FAILED! Please check the failed tests above.")
        
        return test_results

if __name__ == "__main__":
    tester = GymAPITester()
    results = tester.run_all_tests()