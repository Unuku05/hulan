from datetime import date, timedelta

from django.core.management import call_command
from rest_framework.test import APITestCase

from accounts.models import User
from gym.models import Locker, Plan
from school.models import Exam
from shop.models import Product


class FlowTests(APITestCase):
    def setUp(self):
        call_command("seed", "--demo")

    def login(self, email, pw):
        r = self.client.post("/api/auth/login/", {"username": email, "password": pw}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        return r.data["user"]

    def test_register_verify_login(self):
        self.client.credentials()
        r = self.client.post("/api/auth/register/", {"role": "member", "last_name": "А", "first_name": "Б", "email": "x@y.mn", "phone": "9", "password": "secret1"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        bad = self.client.post("/api/auth/login/", {"username": "x@y.mn", "password": "secret1"}, format="json")
        self.assertEqual(bad.status_code, 400)
        code = User.objects.get(email="x@y.mn").email_codes.first().code
        self.assertEqual(self.client.post("/api/auth/verify/", {"email": "x@y.mn", "code": code}, format="json").status_code, 200)
        u = self.login("x@y.mn", "secret1")
        self.assertTrue(u["code"].startswith("GM"))

    def test_payment_checkin_flow(self):
        member = User.objects.get(email="member@fitedu.mn")
        self.login("member@fitedu.mn", "member123")
        plan = Plan.objects.filter(kind="membership", months=1, with_trainer=False).first()
        past = self.client.post("/api/payments/", {"plan": plan.id, "start_date": str(date.today() - timedelta(days=1))}, format="json")
        self.assertEqual(past.status_code, 400)
        r = self.client.post("/api/payments/", {"plan": plan.id, "start_date": str(date.today())}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        pid = r.data["id"]
        self.assertEqual(self.client.post(f"/api/payments/{pid}/pay/", {"method": "cash"}, format="json").status_code, 403)
        self.login("reception@fitedu.mn", "reception123")
        self.assertEqual(self.client.post(f"/api/payments/{pid}/pay/", {"method": "qpay"}, format="json").status_code, 200)
        locker = Locker.objects.first()
        ci = self.client.post("/api/attendance/check_in/", {"member": member.id, "locker": locker.id}, format="json")
        self.assertEqual(ci.status_code, 201, ci.content)
        locker.refresh_from_db()
        self.assertEqual(locker.status, "occupied")
        dup = self.client.post("/api/attendance/check_in/", {"member": member.id}, format="json")
        self.assertEqual(dup.status_code, 400)
        co = self.client.post("/api/attendance/check_out/", {"member": member.id}, format="json")
        self.assertEqual(co.status_code, 200)
        locker.refresh_from_db()
        self.assertEqual(locker.status, "free")
        self.assertEqual(self.client.get("/api/dashboard/").data["pending_payments"], 0)

    def test_trainer_member_plan(self):
        member = User.objects.get(email="member@fitedu.mn")
        self.login("trainer@fitedu.mn", "trainer123")
        r = self.client.post("/api/workouts/", {"member": member.id, "date": str(date.today()), "title": "Хөл"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        wid = r.data["id"]
        other = User.objects.create(username="o", email="o@o.mn", role="member")
        bad = self.client.post("/api/workouts/", {"member": other.id, "date": str(date.today()), "title": "X"}, format="json")
        self.assertEqual(bad.status_code, 403)
        self.login("member@fitedu.mn", "member123")
        self.assertEqual(self.client.patch(f"/api/workouts/{wid}/", {"done": True}, format="json").status_code, 200)
        self.assertEqual(self.client.patch(f"/api/workouts/{wid}/", {"title": "Хуурамч"}, format="json").status_code, 403)
        mine = self.client.post("/api/workouts/", {"date": str(date.today()), "title": "Өөрийн дасгал"}, format="json")
        self.assertEqual(mine.status_code, 201, mine.content)

    def test_school_flow(self):
        student = User.objects.get(email="student@fitedu.mn")
        self.login("teacher@fitedu.mn", "teacher123")
        exam = Exam.objects.first()
        r = self.client.post("/api/exam-results/", {"exam": exam.id, "student": student.id, "score": 80}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.data["passed"])
        c = self.client.post("/api/certificates/", {"student": student.id, "exam": exam.id, "note": "Баяр хүргэе"}, format="json")
        self.assertEqual(c.status_code, 201, c.content)
        self.login("student@fitedu.mn", "student123")
        self.assertEqual(len(self.client.get("/api/certificates/").data), 1)
        self.assertEqual(self.client.post("/api/lessons/", {"title": "x", "date": str(date.today()), "student": student.id}, format="json").status_code, 403)

    def test_shop_stock(self):
        self.login("member@fitedu.mn", "member123")
        p = Product.objects.get(name="Ус 0.5л")
        r = self.client.post("/api/orders/", {"items": [{"product": p.id, "qty": 3}]}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        p.refresh_from_db()
        self.assertEqual(p.stock, 97)
        over = self.client.post("/api/orders/", {"items": [{"product": p.id, "qty": 999}]}, format="json")
        self.assertEqual(over.status_code, 400)

    def test_admin_create_user_and_roles(self):
        self.login("admin@fitedu.mn", "admin123")
        r = self.client.post("/api/users/", {"role": "trainer", "email": "t2@x.mn", "first_name": "A", "last_name": "B", "phone": "1"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.data["code"].startswith("TR") and r.data["must_change_password"])
        self.assertTrue(self.client.get("/api/reports/").status_code == 200)
        self.login("member@fitedu.mn", "member123")
        self.assertEqual(self.client.get("/api/users/").data, [])
        self.assertEqual(self.client.get("/api/reports/").status_code, 403)


class FrontDeskChargeTests(APITestCase):
    def test_reception_charges_member(self):
        call_command("seed", "--demo")
        r = self.client.post("/api/auth/login/", {"username": "reception@fitedu.mn", "password": "reception123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        member = User.objects.get(email="member@fitedu.mn")
        plan = Plan.objects.filter(kind="membership", months=3, with_trainer=False).first()
        p = self.client.post("/api/payments/", {"plan": plan.id, "start_date": str(date.today()), "user": member.id}, format="json")
        self.assertEqual(p.status_code, 201, p.content)
        self.assertEqual(p.data["user"], member.id)
        ok = self.client.post(f"/api/payments/{p.data['id']}/pay/", {"method": "card"}, format="json")
        self.assertEqual(ok.status_code, 200)
        wrong = Plan.objects.filter(kind="course").first()
        bad = self.client.post("/api/payments/", {"plan": wrong.id, "start_date": str(date.today()), "user": member.id}, format="json")
        self.assertEqual(bad.status_code, 400)


class ReceptionRegisterTests(APITestCase):
    def setUp(self):
        call_command("seed", "--demo")
        r = self.client.post("/api/auth/login/", {"username": "reception@fitedu.mn", "password": "reception123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])

    def reg(self, email, role="member", **extra):
        return self.client.post("/api/users/", {"role": role, "last_name": "Б", "first_name": "А", "email": email, "phone": "9911", **extra}, format="json")

    def test_member_auto_trainer(self):
        r = self.reg("m1@x.mn")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.data["code"].startswith("GM"))
        self.assertIsNotNone(r.data["assigned_to"])
        self.assertFalse(r.data["assignment_pending"])
        self.assertTrue(r.data["must_change_password"] and r.data["temp_password"])

    def test_member_without_trainer_required(self):
        r = self.reg("m2@x.mn", trainer_required=False)
        self.assertEqual(r.status_code, 201, r.content)
        self.assertIsNone(r.data["assigned_to"])

    def test_student_auto_and_wrong_role(self):
        r = self.reg("s1@x.mn", role="student")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.data["code"].startswith("ST"))
        self.assertIsNotNone(r.data["assigned_to"])
        trainer = User.objects.get(email="trainer@fitedu.mn")
        bad = self.reg("s2@x.mn", role="student", assigned_to=trainer.id)
        self.assertEqual(bad.status_code, 400)

    def test_auto_balances_load(self):
        t2 = User.objects.create(username="t2", email="t2@x.mn", role="trainer", is_active=True)
        ids = [self.reg(f"b{i}@x.mn").data["assigned_to"] for i in range(4)]
        self.assertEqual(sorted(ids.count(i) for i in set(ids)), [2, 2])
        self.assertIn(t2.id, ids)

    def test_reception_limits_and_lists(self):
        self.assertEqual(self.reg("t9@x.mn", role="trainer").status_code, 400)
        self.assertEqual(len(self.client.get("/api/users/?role=trainer").data), 1)
        self.assertEqual(len(self.client.get("/api/users/?role=teacher").data), 1)
        self.assertTrue(all(u["role"] in ("member", "student") for u in self.client.get("/api/users/").data))
        self.assertEqual(self.reg("member@fitedu.mn").status_code, 400)

    def test_self_register_pending_then_reception_assigns(self):
        self.client.credentials()
        self.client.post("/api/auth/register/", {"role": "member", "last_name": "А", "first_name": "Б", "email": "self@x.mn", "phone": "9", "password": "secret1"}, format="json")
        u = User.objects.get(email="self@x.mn")
        self.assertTrue(u.assignment_pending)
        r = self.client.post("/api/auth/login/", {"username": "reception@fitedu.mn", "password": "reception123"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        trainer = User.objects.get(email="trainer@fitedu.mn")
        self.assertEqual(len(self.client.get("/api/users/?assignment_pending=true").data), 1)
        self.assertEqual(self.client.patch(f"/api/users/{u.id}/", {"assigned_to": trainer.id}, format="json").status_code, 200)
        u.refresh_from_db()
        self.assertFalse(u.assignment_pending)
        self.assertEqual(u.assigned_to_id, trainer.id)
