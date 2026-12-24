import os
from datetime import date, timedelta

from django.core.management.base import BaseCommand

from accounts.models import User
from gym.models import BodyMeasurement, Locker, MealPlan, Membership, Plan, Workout
from school.models import Exam, Lesson
from shop.models import Product


class Command(BaseCommand):
    help = "Анхны өгөгдөл: админ, үнийн багцууд, локер, жишээ бүтээгдэхүүн, туршилтын хэрэглэгчид"

    def add_arguments(self, parser):
        parser.add_argument("--demo", action="store_true", help="Туршилтын дүр бүрийн хэрэглэгч, өгөгдөл нэмэх")

    def mk(self, role, email, first, last, password, **kw):
        u, created = User.objects.get_or_create(email=email, defaults=dict(
            username=email, role=role, first_name=first, last_name=last, email_verified=True, **kw))
        if created:
            u.set_password(password)
            u.save()
        return u

    def handle(self, *a, **o):
        admin = self.mk("admin", os.getenv("ADMIN_EMAIL", "admin@fitedu.mn"), "Админ", "Системийн", os.getenv("ADMIN_PASSWORD", "admin123"), is_staff=True, is_superuser=True)
        if not Plan.objects.exists():
            for months, price in [(1, 60000), (3, 160000), (6, 290000), (12, 520000)]:
                Plan.objects.create(kind="membership", months=months, price=price)
                Plan.objects.create(kind="membership", months=months, price=price * 2, with_trainer=True)
                Plan.objects.create(kind="course", months=months, price=price * 2)
        if not Locker.objects.exists():
            Locker.objects.bulk_create([Locker(number=i) for i in range(1, 41)])
        if not Product.objects.exists():
            for n, c, p, s in [("Whey protein 2kg", "supplement", 145000, 12), ("Creatine 300g", "supplement", 68000, 8),
                               ("Спорт цамц", "clothing", 35000, 20), ("Гар бээлий", "clothing", 22000, 15),
                               ("Ус 0.5л", "drink", 1500, 100), ("Energy drink", "drink", 4500, 40)]:
                Product.objects.create(name=n, category=c, price=p, stock=s)
        if o["demo"]:
            today = date.today()
            trainer = self.mk("trainer", "trainer@fitedu.mn", "Бат", "Дасгажуулагч", "trainer123", must_change_password=False)
            teacher = self.mk("teacher", "teacher@fitedu.mn", "Сараа", "Багш", "teacher123")
            self.mk("reception", "reception@fitedu.mn", "Оюуна", "Ресепшион", "reception123")
            m = self.mk("member", "member@fitedu.mn", "Тэмүүлэн", "Гишүүн", "member123", assigned_to=trainer, phone="99112233")
            s = self.mk("student", "student@fitedu.mn", "Номин", "Сурагч", "student123", assigned_to=teacher, phone="88112233")
            if not m.memberships.exists():
                plan = Plan.objects.filter(kind="membership", months=3, with_trainer=True).first()
                Membership.objects.create(user=m, plan=plan, start_date=today - timedelta(days=10), end_date=today + timedelta(days=80))
                for i in range(7):
                    Workout.objects.create(member=m, created_by=trainer, date=today + timedelta(days=i), title=["Хөл", "Цээж", "Нуруу", "Мөр", "Гар", "Кардио", "Амралт"][i], details="4x10")
                    MealPlan.objects.create(member=m, created_by=trainer, date=today + timedelta(days=i), meal_type="lunch", description="Тахианы мах, будаа, салад", calories=650)
                for i, w in enumerate([84.0, 82.8, 81.5]):
                    BodyMeasurement.objects.create(member=m, date=today - timedelta(days=60 - i * 30), weight=w, height=178, body_fat=22 - i, waist=92 - i * 2)
            if not Lesson.objects.exists():
                Lesson.objects.create(teacher=teacher, student=s, title="Анатомийн үндэс", kind="video", date=today, description="1-р хичээл")
                Exam.objects.create(teacher=teacher, title="Эхний шалгалт", date=today + timedelta(days=14))
            self.stdout.write("Demo хэрэглэгчид: admin@/trainer@/teacher@/reception@/member@/student@fitedu.mn")
        self.stdout.write(self.style.SUCCESS("Seed дууслаа"))
