from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    assigned_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default="")
    assigned_phone = serializers.CharField(source="assigned_to.phone", read_only=True, default="")
    assigned_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id", "code", "role", "email", "first_name", "last_name", "full_name", "phone", "avatar",
            "assigned_to", "assigned_name", "assigned_phone", "assigned_count", "trainer_required", "assignment_pending", "goal", "birth_date", "gender", "bio", "is_active",
            "email_verified", "must_change_password", "date_joined",
        ]
        read_only_fields = ["code", "email_verified", "must_change_password", "date_joined"]

    def get_assigned_count(self, obj):
        return obj.assigned_users.filter(role__in=("member", "student")).count() if obj.role in ("trainer", "teacher") else None

    def validate(self, attrs):
        role = attrs.get("role", getattr(self.instance, "role", None))
        assigned = attrs.get("assigned_to", getattr(self.instance, "assigned_to", None))
        expected = {"member": "trainer", "student": "teacher"}.get(role)
        if assigned and (expected is None or assigned.role != expected):
            raise serializers.ValidationError({"assigned_to": f"{role} requires a {expected}."})
        return attrs


class ProfileSerializer(serializers.ModelSerializer):
    """Өөрийн профайл: код, дүр, имэйл-ийг өөрчилж болохгүй."""

    full_name = serializers.CharField(read_only=True)
    assigned_name = serializers.CharField(source="assigned_to.full_name", read_only=True, default="")
    assigned_phone = serializers.CharField(source="assigned_to.phone", read_only=True, default="")

    class Meta:
        model = User
        fields = [
            "id", "code", "role", "email", "first_name", "last_name", "full_name", "phone", "avatar",
            "assigned_to", "assigned_name", "assigned_phone", "goal", "birth_date", "gender", "bio",
            "email_verified", "must_change_password", "username",
        ]
        read_only_fields = ["code", "role", "email", "assigned_to", "email_verified", "must_change_password"]


class RegisterSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["member", "student"])
    last_name = serializers.CharField(max_length=150)
    first_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30)
    password = serializers.CharField(min_length=6, write_only=True)
    goal = serializers.CharField(max_length=255, required=False, allow_blank=True)
    birth_date = serializers.DateField(required=False, allow_null=True)
    gender = serializers.CharField(max_length=10, required=False, allow_blank=True)
    trainer_required = serializers.BooleanField(required=False, default=True)

    def validate_email(self, v):
        if User.objects.filter(email__iexact=v).exists():
            raise serializers.ValidationError("Энэ имэйл бүртгэлтэй байна")
        return v.lower()


class LoginSerializer(TokenObtainPairSerializer):
    """Имэйл, хэрэглэгчийн код эсвэл нэрээр нэвтэрнэ."""

    def validate(self, attrs):
        login = attrs.get(self.username_field, "").strip()
        user = (
            User.objects.filter(email__iexact=login).first()
            or User.objects.filter(code__iexact=login).first()
            or User.objects.filter(username__iexact=login).first()
        )
        if user:
            attrs[self.username_field] = user.username
        data = super().validate(attrs)
        if self.user.role in ("member", "student") and not self.user.email_verified:
            raise serializers.ValidationError({"detail": "Имэйл баталгаажаагүй байна", "code": "email_not_verified"})
        data["user"] = ProfileSerializer(self.user, context=self.context).data
        return data
