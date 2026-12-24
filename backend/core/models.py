from django.conf import settings
from django.db import models


class Notification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    kind = models.CharField(max_length=30, default="info")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class AuditLog(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL)
    action = models.CharField(max_length=100)
    detail = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Setting(models.Model):
    """Фитнессийн нэр, лого, уриа, холбоо барих мэдээлэл гэх мэт (админ засна)."""

    key = models.CharField(max_length=100, unique=True)
    value = models.TextField(blank=True)

    DEFAULTS = {
        "gym_name": "HRfitness pro academy",
        "slogan": "Эрүүл бие, хүчтэй оюун",
        "phone": "+976 0000 0000",
        "email": "info@example.mn",
        "address": "Улаанбаатар хот",
        "facebook": "",
        "instagram": "",
        "open_hours": "06:00 - 23:00",
    }


def notify(user, title, body="", kind="info"):
    return Notification.objects.create(user=user, title=title, body=body, kind=kind)


def audit(user, action, detail=""):
    return AuditLog.objects.create(user=user if getattr(user, "pk", None) else None, action=action, detail=detail)
