from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import EmailCode, User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("code", "username", "role", "first_name", "last_name", "email", "is_active")
    list_filter = ("role", "is_active")
    fieldsets = UserAdmin.fieldsets + (("Fitness", {"fields": ("role", "code", "phone", "avatar", "assigned_to", "goal", "email_verified", "must_change_password")}),)


admin.site.register(EmailCode)
