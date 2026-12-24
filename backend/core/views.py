from datetime import date, timedelta

from django.db.models import Count, Sum
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import serializers

from accounts.models import User
from gym.models import Attendance, Locker, Membership, PaymentRequest, Workout, MealPlan
from school.models import Certificate, Exam, ExamResult, Lesson
from shop.models import Order, Product

from .models import AuditLog, Notification, Setting, audit


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "body", "kind", "is_read", "created_at"]


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        n = self.get_object()
        n.is_read = True
        n.save()
        return Response({"ok": True})

    @action(detail=False, methods=["post"])
    def read_all(self, request):
        self.get_queryset().update(is_read=True)
        return Response({"ok": True})

    @action(detail=False, methods=["post"])
    def broadcast(self, request):
        """Админ: тухайн дүрийн бүх хэрэглэгчид мэдэгдэл илгээнэ (хямдрал, зар гэх мэт)."""
        if request.user.role != "admin":
            raise PermissionDenied("Зөвхөн админ")
        role = request.data.get("role")
        title = (request.data.get("title") or "").strip()
        if not title:
            return Response({"detail": "Гарчиг оруулна уу"}, status=400)
        qs = User.objects.filter(is_active=True)
        if role:
            qs = qs.filter(role=role)
        Notification.objects.bulk_create([Notification(user=u, title=title, body=request.data.get("body", ""), kind="promo") for u in qs])
        audit(request.user, "notification.broadcast", f"{role or 'all'}: {title}")
        return Response({"sent": qs.count()})


class AuditSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True, default="")

    class Meta:
        model = AuditLog
        fields = ["id", "user_name", "action", "detail", "created_at"]


class AuditViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditSerializer

    def get_queryset(self):
        if self.request.user.role != "admin":
            return AuditLog.objects.none()
        return AuditLog.objects.select_related("user")[:300]


def _settings():
    d = dict(Setting.DEFAULTS)
    d.update({s.key: s.value for s in Setting.objects.all()})
    return d


@api_view(["GET", "PUT"])
@permission_classes([AllowAny])
def gym_settings(request):
    if request.method == "PUT":
        if not (request.user.is_authenticated and request.user.role == "admin"):
            raise PermissionDenied("Зөвхөн админ")
        for k, v in request.data.items():
            if k in Setting.DEFAULTS:
                Setting.objects.update_or_create(key=k, defaults={"value": str(v)})
        audit(request.user, "settings.update")
    return Response(_settings())


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard(request):
    u, today = request.user, date.today()
    r = u.role
    out = {"role": r}
    if r in ("member",):
        ms = u.memberships.order_by("-end_date").first()
        att = Attendance.objects.filter(member=u, check_out__isnull=True).select_related("locker").first()
        out.update({
            "days_left": (ms.end_date - today).days if ms else None,
            "end_date": ms.end_date if ms else None,
            "checked_in": att.check_in if att else None,
            "locker": att.locker.number if att and att.locker else None,
            "visits_30d": Attendance.objects.filter(member=u, check_in__date__gte=today - timedelta(days=30)).count(),
            "today_workouts": list(Workout.objects.filter(member=u, date=today).values("id", "title", "done")),
            "today_meals": list(MealPlan.objects.filter(member=u, date=today).values("id", "meal_type", "description", "calories", "done")),
            "week_done": Workout.objects.filter(member=u, done=True, date__gte=today - timedelta(days=6)).count(),
            "week_total": Workout.objects.filter(member=u, date__gte=today - timedelta(days=6), date__lte=today).count(),
            "trainer": u.assigned_to.full_name if u.assigned_to else None,
        })
    elif r == "student":
        out.update({
            "today_lessons": list(Lesson.objects.filter(student=u, date=today).values("id", "title", "kind", "time", "done")),
            "lessons_done": Lesson.objects.filter(student=u, done=True).count(),
            "lessons_total": Lesson.objects.filter(student=u).count(),
            "exams_passed": ExamResult.objects.filter(student=u, passed=True).count(),
            "certificates": Certificate.objects.filter(student=u).count(),
            "teacher": u.assigned_to.full_name if u.assigned_to else None,
            "next_exam": Exam.objects.filter(teacher_id=u.assigned_to_id, date__gte=today).order_by("date").values("title", "date").first() if u.assigned_to_id else None,
        })
    elif r == "reception":
        lockers = Locker.objects.values("status").annotate(c=Count("id"))
        out.update({
            "today_attendance": Attendance.objects.filter(check_in__date=today).count(),
            "inside_now": Attendance.objects.filter(check_out__isnull=True).count(),
            "lockers": {x["status"]: x["c"] for x in lockers},
            "pending_payments": PaymentRequest.objects.filter(status="pending").count(),
            "expiring": Membership.objects.filter(end_date__gte=today, end_date__lte=today + timedelta(days=1)).count(),
            "expired": User.objects.filter(role="member", memberships__isnull=False).exclude(memberships__end_date__gte=today).distinct().count(),
            "members": User.objects.filter(role="member").count(),
            "new_orders": Order.objects.filter(status="new").count(),
        })
    elif r == "trainer":
        mine = User.objects.filter(role="member", assigned_to=u)
        out.update({
            "members": mine.count(),
            "today_attendance": Attendance.objects.filter(member__in=mine, check_in__date=today).count(),
            "today_workouts": Workout.objects.filter(member__in=mine, date=today).count(),
            "today_done": Workout.objects.filter(member__in=mine, date=today, done=True).count(),
            "members_list": list(mine.values("id", "code", "first_name", "last_name")[:8]),
            "no_plan": mine.exclude(workouts__date__gte=today).count(),
        })
    elif r == "teacher":
        mine = User.objects.filter(role="student", assigned_to=u)
        out.update({
            "students": mine.count(),
            "today_lessons": Lesson.objects.filter(teacher=u, date=today).count(),
            "upcoming_exams": Exam.objects.filter(teacher=u, date__gte=today).count(),
            "certificates": Certificate.objects.filter(student__in=mine).count(),
            "unpaid": PaymentRequest.objects.filter(user__in=mine, status="pending").count(),
        })
    else:  # admin
        out.update({
            "users": User.objects.count(),
            "members": User.objects.filter(role="member").count(),
            "students": User.objects.filter(role="student").count(),
            "staff": User.objects.exclude(role__in=["member", "student"]).count(),
            "revenue_30d": int(PaymentRequest.objects.filter(status="paid", paid_at__date__gte=today - timedelta(days=30)).aggregate(s=Sum("amount"))["s"] or 0),
            "shop_30d": int(Order.objects.exclude(status="cancelled").filter(created_at__date__gte=today - timedelta(days=30)).aggregate(s=Sum("total"))["s"] or 0),
            "today_attendance": Attendance.objects.filter(check_in__date=today).count(),
            "low_stock": Product.objects.filter(stock__lte=3, active=True).count(),
        })
    return Response(out)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def reports(request):
    if request.user.role not in ("admin", "reception"):
        raise PermissionDenied("Эрх хүрэхгүй")
    today = date.today()
    days = int(request.query_params.get("days", 14))
    series = []
    for i in range(days - 1, -1, -1):
        d = today - timedelta(days=i)
        series.append({
            "date": d.isoformat(),
            "attendance": Attendance.objects.filter(check_in__date=d).count(),
            "revenue": int(PaymentRequest.objects.filter(status="paid", paid_at__date=d).aggregate(s=Sum("amount"))["s"] or 0),
            "shop": int(Order.objects.exclude(status="cancelled").filter(created_at__date=d).aggregate(s=Sum("total"))["s"] or 0),
        })
    by_method = PaymentRequest.objects.filter(status="paid").values("method").annotate(s=Sum("amount"), c=Count("id"))
    top = Product.objects.annotate(sold=Sum("orderitem__qty")).order_by("-sold")[:5]
    return Response({
        "series": series,
        "by_method": [{"method": x["method"], "sum": int(x["s"] or 0), "count": x["c"]} for x in by_method],
        "top_products": [{"name": p.name, "sold": p.sold or 0, "stock": p.stock} for p in top],
        "role_counts": list(User.objects.values("role").annotate(c=Count("id"))),
    })
