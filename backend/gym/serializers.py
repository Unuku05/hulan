from datetime import date

from rest_framework import serializers

from .models import Attendance, BodyMeasurement, Locker, MealPlan, Membership, PaymentRequest, Plan, Workout


class PlanSerializer(serializers.ModelSerializer):
    final_price = serializers.IntegerField(read_only=True)

    class Meta:
        model = Plan
        fields = "__all__"


class LockerSerializer(serializers.ModelSerializer):
    holder = serializers.SerializerMethodField()

    class Meta:
        model = Locker
        fields = ["id", "number", "status", "holder"]

    def get_holder(self, obj):
        a = obj.attendance_set.filter(check_out__isnull=True).select_related("member").first()
        return a.member.full_name if a and obj.status == "occupied" else None


class AttendanceSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name", read_only=True)
    member_code = serializers.CharField(source="member.code", read_only=True)
    locker_number = serializers.IntegerField(source="locker.number", read_only=True, default=None)
    days_left = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = ["id", "member", "member_name", "member_code", "locker", "locker_number", "check_in", "check_out", "days_left"]

    def get_days_left(self, obj):
        return days_left(obj.member)


def days_left(user):
    m = user.memberships.filter(plan__kind="membership").order_by("-end_date").first()
    if not m:
        return None
    return (m.end_date - date.today()).days


class MembershipSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_code = serializers.CharField(source="user.code", read_only=True)
    plan_months = serializers.IntegerField(source="plan.months", read_only=True)
    days_left = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = ["id", "user", "user_name", "user_code", "plan", "plan_months", "start_date", "end_date", "days_left"]

    def get_days_left(self, obj):
        return (obj.end_date - date.today()).days


class PaymentRequestSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_code = serializers.CharField(source="user.code", read_only=True)
    plan_label = serializers.SerializerMethodField()

    class Meta:
        model = PaymentRequest
        fields = [
            "id", "user", "user_name", "user_code", "plan", "plan_label", "start_date", "end_date",
            "amount", "method", "status", "created_at", "paid_at",
        ]
        read_only_fields = ["user", "end_date", "amount", "method", "status", "paid_at"]

    def get_plan_label(self, obj):
        return f"{obj.plan.get_kind_display()} · {obj.plan.months} сар"

    def validate_start_date(self, v):
        if v < date.today():
            raise serializers.ValidationError("Эхлэх огноо өнөөдрөөс хойш байх ёстой")
        return v

    def validate_plan(self, p):
        if not p.active:
            raise serializers.ValidationError("Энэ багц идэвхгүй байна")
        return p


class WorkoutSerializer(serializers.ModelSerializer):
    by_trainer = serializers.SerializerMethodField()

    class Meta:
        model = Workout
        fields = ["id", "member", "created_by", "by_trainer", "date", "title", "details", "done"]
        read_only_fields = ["created_by"]
        extra_kwargs = {"member": {"required": False}}

    def get_by_trainer(self, obj):
        return bool(obj.created_by_id and obj.created_by_id != obj.member_id)


class MealSerializer(serializers.ModelSerializer):
    by_trainer = serializers.SerializerMethodField()

    class Meta:
        model = MealPlan
        fields = ["id", "member", "created_by", "by_trainer", "date", "meal_type", "description", "calories", "done"]
        read_only_fields = ["created_by"]
        extra_kwargs = {"member": {"required": False}}

    def get_by_trainer(self, obj):
        return bool(obj.created_by_id and obj.created_by_id != obj.member_id)


class MeasurementSerializer(serializers.ModelSerializer):
    class Meta:
        model = BodyMeasurement
        fields = ["id", "member", "date", "weight", "height", "body_fat", "chest", "waist", "hips", "photo", "note"]
        extra_kwargs = {"member": {"required": False}}
