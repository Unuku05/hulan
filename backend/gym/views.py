import json
import os
from datetime import date
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.db import transaction
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.models import User
from core.api import OwnedViewSet
from core.models import audit, notify

from .models import Attendance, BodyMeasurement, Locker, MealPlan, Membership, PaymentRequest, Plan, Workout
from .serializers import (
    AttendanceSerializer, LockerSerializer, MealSerializer, MeasurementSerializer, MembershipSerializer,
    PaymentRequestSerializer, PlanSerializer, WorkoutSerializer,
)

FRONT_DESK = ("admin", "reception")


class PlanViewSet(viewsets.ModelViewSet):
    serializer_class = PlanSerializer

    def get_queryset(self):
        qs = Plan.objects.all()
        kind = self.request.query_params.get("kind")
        if kind:
            qs = qs.filter(kind=kind)
        if self.request.user.role != "admin":
            qs = qs.filter(active=True)
        return qs

    def _admin_only(self):
        if self.request.user.role != "admin":
            raise PermissionDenied("Зөвхөн админ")

    def perform_create(self, s):
        self._admin_only()
        s.save()

    def perform_update(self, s):
        self._admin_only()
        s.save()
        audit(self.request.user, "plan.update", f"{s.instance.id}")

    def perform_destroy(self, i):
        self._admin_only()
        i.delete()


class LockerViewSet(viewsets.ModelViewSet):
    queryset = Locker.objects.all()
    serializer_class = LockerSerializer

    def get_queryset(self):
        if self.request.user.role in FRONT_DESK + ("trainer",):
            return Locker.objects.all()
        return Locker.objects.none()

    def _check(self):
        if self.request.user.role not in FRONT_DESK:
            raise PermissionDenied("Эрх хүрэхгүй")

    def perform_create(self, s):
        self._check()
        s.save()

    def perform_update(self, s):
        self._check()
        s.save()

    def perform_destroy(self, i):
        self._check()
        i.delete()


class AttendanceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AttendanceSerializer

    def get_queryset(self):
        u = self.request.user
        qs = Attendance.objects.select_related("member", "locker")
        if self.request.query_params.get("today"):
            qs = qs.filter(check_in__date=timezone.localdate())
        if self.request.query_params.get("open"):
            qs = qs.filter(check_out__isnull=True)
        mid = self.request.query_params.get("member")
        if mid:
            qs = qs.filter(member_id=mid)
        if u.role in FRONT_DESK:
            return qs
        if u.role == "member":
            return qs.filter(member=u)
        if u.role == "trainer":
            return qs.filter(member__assigned_to=u)
        return qs.none()

    @action(detail=False, methods=["post"])
    @transaction.atomic
    def check_in(self, request):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        member = User.objects.filter(pk=request.data.get("member"), role="member").first()
        if not member:
            raise ValidationError("Гишүүн олдсонгүй")
        if Attendance.objects.filter(member=member, check_out__isnull=True).exists():
            raise ValidationError("Энэ гишүүн аль хэдийн ирцээ бүртгүүлсэн байна")
        ms = member.memberships.order_by("-end_date").first()
        if not ms or ms.end_date < date.today():
            raise ValidationError("Гишүүнчлэлийн хугацаа дууссан байна. Төлбөр төлүүлнэ үү")
        locker = None
        if request.data.get("locker"):
            locker = Locker.objects.select_for_update().filter(pk=request.data["locker"]).first()
            if not locker or locker.status != "free":
                raise ValidationError("Локер сул биш байна")
            locker.status = "occupied"
            locker.save()
        a = Attendance.objects.create(member=member, locker=locker)
        audit(request.user, "attendance.in", member.code)
        return Response(AttendanceSerializer(a).data, status=201)

    @action(detail=False, methods=["post"])
    @transaction.atomic
    def check_out(self, request):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        a = Attendance.objects.filter(member_id=request.data.get("member"), check_out__isnull=True).first()
        if not a:
            raise ValidationError("Нээлттэй ирц олдсонгүй")
        a.check_out = timezone.now()
        a.save()
        if a.locker:
            a.locker.status = "free"
            a.locker.save()
        audit(request.user, "attendance.out", a.member.code)
        return Response(AttendanceSerializer(a).data)


class MembershipViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MembershipSerializer

    def get_queryset(self):
        u = self.request.user
        qs = Membership.objects.select_related("user", "plan")
        qp = self.request.query_params
        if qp.get("expired"):
            qs = qs.filter(end_date__lt=date.today())
        if qp.get("user"):
            qs = qs.filter(user_id=qp["user"])
        if u.role in FRONT_DESK:
            return qs
        if u.role in ("member", "student"):
            return qs.filter(user=u)
        if u.role in ("trainer", "teacher"):
            return qs.filter(user__assigned_to=u)
        return qs.none()


class PaymentRequestViewSet(viewsets.ModelViewSet):
    serializer_class = PaymentRequestSerializer
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        u = self.request.user
        qs = PaymentRequest.objects.select_related("user", "plan")
        if self.request.query_params.get("status"):
            qs = qs.filter(status=self.request.query_params["status"])
        if u.role in FRONT_DESK:
            return qs
        if u.role in ("member", "student"):
            return qs.filter(user=u)
        if u.role == "teacher":
            return qs.filter(user__assigned_to=u)
        return qs.none()

    def perform_create(self, s):
        actor = self.request.user
        if actor.role not in ("member", "student") and actor.role not in FRONT_DESK:
            raise PermissionDenied("Эрх хүрэхгүй")
        u = actor
        if actor.role in FRONT_DESK:
            # Ресепшин/админ гишүүн, сурагчийн өмнөөс хүсэлт үүсгэнэ
            u = User.objects.filter(pk=self.request.data.get("user"), role__in=["member", "student"]).first()
            if not u:
                raise ValidationError("Гишүүн эсвэл сурагч сонгоно уу")
        plan = s.validated_data["plan"]
        if u.role == "member" and plan.kind != "membership":
            raise ValidationError("Гишүүнчлэлийн багц сонгоно уу")
        if u.role == "student" and plan.kind != "course":
            raise ValidationError("Сургалтын багц сонгоно уу")
        start = s.validated_data["start_date"]
        end = Membership.calc_end(start, plan.months)
        s.save(user=u, end_date=end, amount=plan.final_price)
        if actor.role not in FRONT_DESK:
            for r in User.objects.filter(role="reception"):
                notify(r, "Төлбөрийн хүсэлт ирлээ", f"{u.full_name} · {plan.months} сар", "payment")

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def pay(self, request, pk=None):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        pr = self.get_object()
        method = request.data.get("method")
        if method not in ("cash", "card", "qpay"):
            raise ValidationError("Төлбөрийн төрлөө сонгоно уу (бэлэн / карт / QPay)")
        if pr.status != "pending":
            raise ValidationError("Хүсэлт аль хэдийн шийдвэрлэгдсэн")
        pr.method, pr.status, pr.paid_at = method, "paid", timezone.now()
        pr.save()
        Membership.objects.create(user=pr.user, plan=pr.plan, start_date=pr.start_date, end_date=pr.end_date)
        notify(pr.user, "Төлбөр баталгаажлаа", f"{pr.start_date} – {pr.end_date}", "payment")
        audit(request.user, "payment.paid", f"{pr.user.code} {pr.amount} {method}")
        return Response(PaymentRequestSerializer(pr).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        pr = self.get_object()
        pr.status = "rejected"
        pr.save()
        notify(pr.user, "Төлбөрийн хүсэлт татгалзагдлаа", "", "payment")
        return Response(PaymentRequestSerializer(pr).data)

    def perform_destroy(self, i):
        if i.status == "paid":
            raise ValidationError("Төлөгдсөн хүсэлтийг устгах боломжгүй")
        if self.request.user != i.user and self.request.user.role not in FRONT_DESK:
            raise PermissionDenied("Эрх хүрэхгүй")
        i.delete()

    def _bank3_request(self, path, body, token=None):
        """Call Bank3 from the server so credentials and session tokens stay private."""
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = Request(
            f"https://tusul-bank.onrender.com/api/{path}/",
            data=json.dumps(body).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        try:
            with urlopen(request, timeout=20) as response:
                result = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as exc:
            raise ValidationError("Bank3 үйлчилгээтэй холбогдож чадсангүй. Дахин оролдоно уу.") from exc
        if result.get("resultCode") != 200 or not result.get("data"):
            raise ValidationError(result.get("message") or "Bank3 хүсэлтийг амжилтгүй болголоо.")
        return result["data"][0]

    def _bank3_session(self):
        email = os.getenv("BANK3_EMAIL", "").strip()
        passwordhash = os.getenv("BANK3_PASSWORDHASH", "").strip()
        if not email or not passwordhash:
            raise ValidationError("Bank3 тохиргоо дутуу байна. BANK3_EMAIL болон BANK3_PASSWORDHASH тохируулна уу.")
        login = self._bank3_request("login", {"action": "login", "email": email, "passwordhash": passwordhash})
        if not login.get("session_token") or not login.get("account_id"):
            raise ValidationError("Bank3 нэвтрэх хариунд дансны мэдээлэл алга.")
        return login["account_id"], login["session_token"]

    @action(detail=True, methods=["post"])
    def create_qr(self, request, pk=None):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        payment = self.get_object()
        if payment.status != "pending":
            raise ValidationError("Зөвхөн хүлээгдэж буй төлбөрт QR үүсгэнэ.")
        account_id, session_token = self._bank3_session()
        account = self._bank3_request(
            "account", {"action": "getAccountNumber", "account_id": account_id}, session_token
        )
        account_token = account.get("account_token")
        if not account_token:
            raise ValidationError("Bank3 дансны account_token ирсэнгүй.")
        qr = self._bank3_request(
            "qr",
            {
                "action": "createQR",
                "account_id": account_id,
                "account_token": account_token,
                "amount": str(payment.amount),
                "description": f"{payment.user.code} · {payment.plan.months} сарын төлбөр",
            },
            session_token,
        )
        if not qr.get("qr_image") or not qr.get("qr_token"):
            raise ValidationError("Bank3 QR зураг эсвэл qr_token буцаасангүй.")
        return Response({"qr_image": qr["qr_image"], "qrtext": qr.get("qrtext", ""), "qr_token": qr["qr_token"]})

    @action(detail=True, methods=["post"])
    def check_qr(self, request, pk=None):
        if request.user.role not in FRONT_DESK:
            raise PermissionDenied("Зөвхөн ресепшион")
        payment = self.get_object()
        if payment.status != "pending":
            raise ValidationError("Төлбөр аль хэдийн шийдвэрлэгдсэн байна.")
        qr_token = request.data.get("qr_token")
        if not qr_token:
            raise ValidationError("qr_token шаардлагатай.")
        account_id, session_token = self._bank3_session()
        result = self._bank3_request(
            "qr",
            {"action": "getQRDetails", "account_id": account_id, "qr_token": qr_token},
            session_token,
        )
        return Response({"is_paid": bool(result.get("is_paid"))})


class WorkoutViewSet(OwnedViewSet):
    queryset = Workout.objects.all()
    serializer_class = WorkoutSerializer
    owner_edit_fields = ["done"]

    def save_new(self, serializer, **extra):
        super().save_new(serializer, **extra)
        inst = serializer.instance
        if inst.created_by_id != inst.member_id:
            notify(inst.member, "Шинэ дасгал нэмэгдлээ", f"{inst.date} · {inst.title}", "workout")


class MealViewSet(OwnedViewSet):
    queryset = MealPlan.objects.all()
    serializer_class = MealSerializer
    owner_edit_fields = ["done"]

    def save_new(self, serializer, **extra):
        super().save_new(serializer, **extra)
        inst = serializer.instance
        if inst.created_by_id != inst.member_id:
            notify(inst.member, "Шинэ хоолны төлөвлөгөө нэмэгдлээ", f"{inst.date}", "meal")


class MeasurementViewSet(OwnedViewSet):
    queryset = BodyMeasurement.objects.all()
    serializer_class = MeasurementSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
