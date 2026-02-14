#!/usr/bin/env python3
"""
Comprehensive Backend API Test Suite for Gym Management App
Tests all CRUD operations, dashboard stats, member renewal, and settings
"""

import requests
import json
from datetime import datetime, timedelta
import uuid

# Configuration
BASE_URL = "https://gymtrack-46.preview.emergentagent.com/api"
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

class GymManagementTester:
    def __init__(self):
        self.created_member_ids = []
        self.created_staff_ids = []
        self.test_results = {
            "dashboard": False,
            "members_crud": False,
            "member_renewal": False,
            "defaulters": False,
            "staff_crud": False,
            "settings": False
        }
        
    def generate_test_member(self):
        """Generate realistic test member data"""
        unique_id = str(uuid.uuid4())[:8]
        return {
            "name": f"John Smith {unique_id}",
            "phone": f"555-{unique_id[:4]}",
            "email": f"john.smith.{unique_id}@fitnessgym.com",
            "joining_date": datetime.now().isoformat(),
            "plan_type": "monthly",
            "plan_start_date": datetime.now().isoformat(),
            "amount_paid": 50.0,
            "payment_status": "paid"
        }
    
    def generate_test_staff(self):
        """Generate realistic test staff data"""
        unique_id = str(uuid.uuid4())[:8]
        return {
            "name": f"Sarah Johnson {unique_id}",
            "phone": f"555-{unique_id[:4]}",
            "email": f"sarah.johnson.{unique_id}@fitnessgym.com",
            "role": "Personal Trainer",
            "joining_date": datetime.now().isoformat(),
            "salary": 3000.0
        }

    def test_dashboard_api(self):
        """Test GET /api/dashboard endpoint"""
        log_info("Testing Dashboard API...")
        
        try:
            response = requests.get(f"{BASE_URL}/dashboard", timeout=TIMEOUT)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ['total_members', 'active_members', 'expiring_members', 'defaulters', 'total_staff']
                
                if all(field in data for field in required_fields):
                    log_success(f"Dashboard API working - Stats: {data}")
                    self.test_results["dashboard"] = True
                    return True
                else:
                    log_error(f"Dashboard API missing fields. Got: {data}")
                    return False
            else:
                log_error(f"Dashboard API failed with status {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            log_error(f"Dashboard API test failed: {str(e)}")
            return False

    def test_members_crud(self):
        """Test all member CRUD operations"""
        log_info("Testing Members CRUD Operations...")
        
        try:
            # 1. Create Member (POST)
            member_data = self.generate_test_member()
            response = requests.post(f"{BASE_URL}/members", json=member_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Create member failed with status {response.status_code}: {response.text}")
                return False
                
            created_member = response.json()
            member_id = created_member.get('id')
            
            if not member_id:
                log_error(f"Created member missing ID. Response: {created_member}")
                return False
                
            self.created_member_ids.append(member_id)
            log_success(f"Member created successfully with ID: {member_id}")
            
            # 2. Get All Members (GET)
            response = requests.get(f"{BASE_URL}/members", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get all members failed with status {response.status_code}: {response.text}")
                return False
                
            all_members = response.json()
            if not isinstance(all_members, list):
                log_error(f"Get all members should return list. Got: {type(all_members)}")
                return False
                
            log_success(f"Retrieved {len(all_members)} members")
            
            # 3. Get Single Member (GET)
            response = requests.get(f"{BASE_URL}/members/{member_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get single member failed with status {response.status_code}: {response.text}")
                return False
                
            single_member = response.json()
            if single_member.get('id') != member_id:
                log_error(f"Retrieved member ID mismatch. Expected: {member_id}, Got: {single_member.get('id')}")
                return False
                
            log_success(f"Retrieved single member: {single_member.get('name')}")
            
            # 4. Update Member (PUT)
            update_data = {
                "name": "Updated John Smith",
                "amount_paid": 75.0,
                "payment_status": "paid"
            }
            response = requests.put(f"{BASE_URL}/members/{member_id}", json=update_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Update member failed with status {response.status_code}: {response.text}")
                return False
                
            updated_member = response.json()
            if updated_member.get('name') != "Updated John Smith":
                log_error(f"Member update failed. Name not updated: {updated_member.get('name')}")
                return False
                
            log_success(f"Member updated successfully: {updated_member.get('name')}")
            
            # 5. Delete Member (DELETE)
            response = requests.delete(f"{BASE_URL}/members/{member_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Delete member failed with status {response.status_code}: {response.text}")
                return False
                
            delete_result = response.json()
            if "deleted successfully" not in delete_result.get('message', '').lower():
                log_error(f"Delete member unexpected response: {delete_result}")
                return False
                
            log_success("Member deleted successfully")
            self.created_member_ids.remove(member_id)
            
            self.test_results["members_crud"] = True
            return True
            
        except Exception as e:
            log_error(f"Members CRUD test failed: {str(e)}")
            return False

    def test_member_renewal(self):
        """Test member renewal functionality"""
        log_info("Testing Member Renewal...")
        
        try:
            # First create a member
            member_data = self.generate_test_member()
            response = requests.post(f"{BASE_URL}/members", json=member_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Failed to create member for renewal test: {response.text}")
                return False
                
            member = response.json()
            member_id = member.get('id')
            self.created_member_ids.append(member_id)
            
            # Test renewal
            renewal_data = {
                "plan_type": "quarterly",
                "amount_paid": 120.0,
                "payment_status": "paid"
            }
            
            response = requests.post(f"{BASE_URL}/members/{member_id}/renew", json=renewal_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Member renewal failed with status {response.status_code}: {response.text}")
                return False
                
            renewed_member = response.json()
            
            # Verify renewal worked
            if renewed_member.get('plan_type') != "quarterly":
                log_error(f"Renewal plan type not updated. Expected: quarterly, Got: {renewed_member.get('plan_type')}")
                return False
                
            if renewed_member.get('amount_paid') != 120.0:
                log_error(f"Renewal amount not updated. Expected: 120.0, Got: {renewed_member.get('amount_paid')}")
                return False
                
            log_success(f"Member renewed successfully - New plan: {renewed_member.get('plan_type')}")
            
            self.test_results["member_renewal"] = True
            return True
            
        except Exception as e:
            log_error(f"Member renewal test failed: {str(e)}")
            return False

    def test_defaulters_api(self):
        """Test defaulters (expired members) API"""
        log_info("Testing Defaulters API...")
        
        try:
            response = requests.get(f"{BASE_URL}/defaulters", timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Defaulters API failed with status {response.status_code}: {response.text}")
                return False
                
            defaulters = response.json()
            
            if not isinstance(defaulters, list):
                log_error(f"Defaulters API should return list. Got: {type(defaulters)}")
                return False
                
            log_success(f"Defaulters API working - Found {len(defaulters)} defaulters")
            
            self.test_results["defaulters"] = True
            return True
            
        except Exception as e:
            log_error(f"Defaulters API test failed: {str(e)}")
            return False

    def test_staff_crud(self):
        """Test all staff CRUD operations"""
        log_info("Testing Staff CRUD Operations...")
        
        try:
            # 1. Create Staff (POST)
            staff_data = self.generate_test_staff()
            response = requests.post(f"{BASE_URL}/staff", json=staff_data, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Create staff failed with status {response.status_code}: {response.text}")
                return False
                
            created_staff = response.json()
            staff_id = created_staff.get('id')
            
            if not staff_id:
                log_error(f"Created staff missing ID. Response: {created_staff}")
                return False
                
            self.created_staff_ids.append(staff_id)
            log_success(f"Staff created successfully with ID: {staff_id}")
            
            # 2. Get All Staff (GET)
            response = requests.get(f"{BASE_URL}/staff", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get all staff failed with status {response.status_code}: {response.text}")
                return False
                
            all_staff = response.json()
            if not isinstance(all_staff, list):
                log_error(f"Get all staff should return list. Got: {type(all_staff)}")
                return False
                
            log_success(f"Retrieved {len(all_staff)} staff members")
            
            # 3. Get Single Staff (GET)
            response = requests.get(f"{BASE_URL}/staff/{staff_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Get single staff failed with status {response.status_code}: {response.text}")
                return False
                
            single_staff = response.json()
            if single_staff.get('id') != staff_id:
                log_error(f"Retrieved staff ID mismatch. Expected: {staff_id}, Got: {single_staff.get('id')}")
                return False
                
            log_success(f"Retrieved single staff: {single_staff.get('name')}")
            
            # 4. Update Staff (PUT)
            update_data = {
                "name": "Updated Sarah Johnson",
                "role": "Senior Personal Trainer",
                "salary": 3500.0
            }
            response = requests.put(f"{BASE_URL}/staff/{staff_id}", json=update_data, timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Update staff failed with status {response.status_code}: {response.text}")
                return False
                
            updated_staff = response.json()
            if updated_staff.get('name') != "Updated Sarah Johnson":
                log_error(f"Staff update failed. Name not updated: {updated_staff.get('name')}")
                return False
                
            log_success(f"Staff updated successfully: {updated_staff.get('name')}")
            
            # 5. Delete Staff (DELETE)
            response = requests.delete(f"{BASE_URL}/staff/{staff_id}", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Delete staff failed with status {response.status_code}: {response.text}")
                return False
                
            delete_result = response.json()
            if "deleted successfully" not in delete_result.get('message', '').lower():
                log_error(f"Delete staff unexpected response: {delete_result}")
                return False
                
            log_success("Staff deleted successfully")
            self.created_staff_ids.remove(staff_id)
            
            self.test_results["staff_crud"] = True
            return True
            
        except Exception as e:
            log_error(f"Staff CRUD test failed: {str(e)}")
            return False

    def test_settings_api(self):
        """Test settings API (GET and POST)"""
        log_info("Testing Settings API...")
        
        try:
            # 1. Get Settings (GET)
            response = requests.get(f"{BASE_URL}/settings", timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Get settings failed with status {response.status_code}: {response.text}")
                return False
                
            current_settings = response.json()
            log_success(f"Retrieved settings: {current_settings}")
            
            # 2. Save Settings (POST)
            new_settings = {
                "reminder_5_days": True,
                "reminder_3_days": False,
                "reminder_1_day": True,
                "firebase_server_key": "test_key_12345"
            }
            
            response = requests.post(f"{BASE_URL}/settings", json=new_settings, timeout=TIMEOUT)
            
            if response.status_code != 200:
                log_error(f"Save settings failed with status {response.status_code}: {response.text}")
                return False
                
            save_result = response.json()
            if "saved successfully" not in save_result.get('message', '').lower():
                log_error(f"Save settings unexpected response: {save_result}")
                return False
                
            log_success("Settings saved successfully")
            
            # 3. Verify settings were saved (GET again)
            response = requests.get(f"{BASE_URL}/settings", timeout=TIMEOUT)
            if response.status_code != 200:
                log_error(f"Verify settings failed with status {response.status_code}: {response.text}")
                return False
                
            updated_settings = response.json()
            
            if updated_settings.get('reminder_3_days') != False:
                log_error(f"Settings not properly saved. Expected reminder_3_days=False, Got: {updated_settings.get('reminder_3_days')}")
                return False
                
            log_success("Settings verification successful")
            
            self.test_results["settings"] = True
            return True
            
        except Exception as e:
            log_error(f"Settings API test failed: {str(e)}")
            return False

    def cleanup(self):
        """Clean up created test data"""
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

    def run_all_tests(self):
        """Run all backend API tests"""
        print(f"{Colors.BLUE}=== Starting Gym Management Backend API Tests ==={Colors.RESET}")
        print(f"Base URL: {BASE_URL}")
        print()
        
        try:
            # Test each API endpoint
            self.test_dashboard_api()
            print()
            
            self.test_members_crud()
            print()
            
            self.test_member_renewal()
            print()
            
            self.test_defaulters_api()
            print()
            
            self.test_staff_crud()
            print()
            
            self.test_settings_api()
            print()
            
        finally:
            # Always cleanup
            self.cleanup()
            print()
        
        # Print summary
        print(f"{Colors.BLUE}=== TEST SUMMARY ==={Colors.RESET}")
        passed_tests = sum(1 for result in self.test_results.values() if result)
        total_tests = len(self.test_results)
        
        for test_name, result in self.test_results.items():
            status = f"{Colors.GREEN}PASS{Colors.RESET}" if result else f"{Colors.RED}FAIL{Colors.RESET}"
            print(f"  {test_name}: {status}")
        
        print()
        print(f"Overall: {passed_tests}/{total_tests} tests passed")
        
        if passed_tests == total_tests:
            print(f"{Colors.GREEN}🎉 All backend API tests passed!{Colors.RESET}")
            return True
        else:
            print(f"{Colors.RED}❌ Some tests failed. Check logs above.{Colors.RESET}")
            return False

if __name__ == "__main__":
    tester = GymManagementTester()
    success = tester.run_all_tests()
    exit(0 if success else 1)