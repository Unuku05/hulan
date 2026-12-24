from datetime import date

from dateutil.relativedelta import relativedelta
from django.conf import settings
from django.db import models

U = settings.AUTH_USER_MODEL


class Locker(models.Model):
    STATUS = [("free", "Сул"), ("occupied", "Эзэнтэй"), ("repair", "Засвартай")]
    number = models.PositiveIntegerField(unique=True)
    status = models.CharField(max_length=10, choices=STATUS, default="free")

    class Meta:
        ordering = ["number"]


class Attendance(models.Model):
    member = models.ForeignKey(U, on_delete=models.CASCADE, related_name="attendances")
    locker = models.ForeignKey(Locker, null=True, blank=True, on_delete=models.SET_NULL)
    check_in = models.DateTimeField(auto_now_add=True)
    check_out = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-check_in"]


class Plan(models.Model):
    """Үнийн мэдээлэл: гишүүнчлэл (1/3/6/12 сар) болон сургалт. Админ үнэ, хямдрал өөрчилнө."""

    KIND = [("membership", "Гишүүнчлэл"), ("course", "Сургалт")]
    kind = models.CharField(max_length=20, choices=KIND, default="membership")
    months = models.PositiveIntegerField()
    price = models.DecimalField(max_digits=12, decimal_places=0)
    discount_percent = models.PositiveIntegerField(default=0)
    # Нэг удаа ирж дасгал хийх ("зочин") эсвэл дасгажуулагчтай ("гишүүнчлэл") гэсэн ялгаа
    with_trainer = models.BooleanField(default=False)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["kind", "with_trainer", "months"]

    @property
    def final_price(self):
        return int(self.price * (100 - self.discount_percent) / 100)


class Membership(models.Model):
    user = models.ForeignKey(U, on_delete=models.CASCADE, related_name="memberships")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    start_date = models.DateField()
    end_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-end_date"]

    @staticmethod
    def calc_end(start, months):
        return start + relativedelta(months=months)


class PaymentRequest(models.Model):
    STATUS = [("pending", "Хүлээгдэж буй"), ("paid", "Төлөгдсөн"), ("rejected", "Татгалзсан")]
    METHOD = [("", "-"), ("cash", "Бэлэн"), ("card", "Карт"), ("qpay", "QPay")]
    user = models.ForeignKey(U, on_delete=models.CASCADE, related_name="payment_requests")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    start_date = models.DateField()
    end_date = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=0)
    method = models.CharField(max_length=10, choices=METHOD, blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="pending")
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class Workout(models.Model):
    member = models.ForeignKey(U, on_delete=models.CASCADE, related_name="workouts")
    created_by = models.ForeignKey(U, null=True, on_delete=models.SET_NULL, related_name="+")
    date = models.DateField()
    title = models.CharField(max_length=200)
    details = models.TextField(blank=True)  # жш: "Squat 4x10, Bench 4x8"
    done = models.BooleanField(default=False)

    class Meta:
        ordering = ["date", "id"]


class MealPlan(models.Model):
    TYPES = [("breakfast", "Өглөө"), ("lunch", "Өдөр"), ("dinner", "Орой"), ("snack", "Завсар")]
    member = models.ForeignKey(U, on_delete=models.CASCADE, related_name="meals")
    created_by = models.ForeignKey(U, null=True, on_delete=models.SET_NULL, related_name="+")
    date = models.DateField()
    meal_type = models.CharField(max_length=10, choices=TYPES, default="lunch")
    description = models.CharField(max_length=300)
    calories = models.PositiveIntegerField(default=0)
    done = models.BooleanField(default=False)

    class Meta:
        ordering = ["date", "id"]


class BodyMeasurement(models.Model):
    member = models.ForeignKey(U, on_delete=models.CASCADE, related_name="measurements")
    date = models.DateField(default=date.today)
    weight = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    height = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    body_fat = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    chest = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    waist = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    hips = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    photo = models.ImageField(upload_to="progress/", null=True, blank=True)
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["date", "id"]
