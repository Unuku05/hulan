import random
from datetime import timedelta

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone

ROLE_PREFIX = {
    "admin": "AD",
    "member": "GM",
    "trainer": "TR",
    "reception": "RC",
    "teacher": "TC",
    "student": "ST",
}


class User(AbstractUser):
    ROLES = [
        ("admin", "Админ"),
        ("member", "Гишүүн"),
        ("trainer", "Дасгажуулагч"),
        ("reception", "Ресепшион"),
        ("teacher", "Багш"),
        ("student", "Сурагч"),
    ]
    role = models.CharField(max_length=20, choices=ROLES, default="member")
    code = models.CharField(max_length=20, unique=True, blank=True)  # гишүүнчлэл/хэрэглэгчийн код (өөрчлөгдөхгүй)
    phone = models.CharField(max_length=30, blank=True)
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)
    email = models.EmailField(unique=True)
    email_verified = models.BooleanField(default=False)
    must_change_password = models.BooleanField(default=False)  # багш/дасгажуулагч/ресепшион нэг удаагийн нууц үгтэй
    # Хариуцсан хүн: гишүүн -> дасгажуулагч, сурагч -> багш
    assigned_to = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_users"
    )
    trainer_required = models.BooleanField(default=True)
    assignment_pending = models.BooleanField(default=False)
    goal = models.CharField(max_length=255, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    gender = models.CharField(max_length=10, blank=True)
    bio = models.TextField(blank=True)

    def save(self, *args, **kwargs):
        if not self.code:
            self.code = self.next_code(self.role)
        super().save(*args, **kwargs)

    @staticmethod
    def next_code(role):
        prefix = ROLE_PREFIX.get(role, "US")
        last = User.objects.filter(code__startswith=prefix).order_by("-code").first()
        n = int(last.code[len(prefix):]) + 1 if last and last.code[len(prefix):].isdigit() else 1
        return f"{prefix}{n:05d}"

    @property
    def full_name(self):
        return f"{self.last_name} {self.first_name}".strip() or self.username


class EmailCode(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="email_codes")
    code = models.CharField(max_length=6)
    created_at = models.DateTimeField(auto_now_add=True)
    used = models.BooleanField(default=False)

    @classmethod
    def make(cls, user):
        return cls.objects.create(user=user, code=f"{random.randint(0, 999999):06d}")

    def valid(self):
        return not self.used and timezone.now() - self.created_at < timedelta(minutes=15)
