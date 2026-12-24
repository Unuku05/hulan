import secrets
import logging

from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.db.models import Count, Q, Value
from django.db.models.functions import Concat
from rest_framework_simplejwt.views import TokenObtainPairView

from core.models import audit, notify

from .models import EmailCode
from .serializers import LoginSerializer, ProfileSerializer, RegisterSerializer, UserSerializer

User = get_user_model()
logger = logging.getLogger(__name__)


class EmailDeliveryError(Exception):
    pass


def auto_assignee(role):
    manager_role = {"member": "trainer", "student": "teacher"}.get(role)
    if not manager_role:
        return None
    return (User.objects.filter(role=manager_role, is_active=True)
            .annotate(load=Count("assigned_users", filter=Q(assigned_users__role__in=("member", "student"))))
            .order_by("load", "date_joined", "id").first())


def send_code(user):
    ec = EmailCode.make(user)
    try:
        sent = send_mail(
            "Баталгаажуулах код",
            f"Таны баталгаажуулах код: {ec.code}\nКод 15 минут хүчинтэй.",
            None,
            [user.email],
            fail_silently=False,
        )
        if not sent:
            raise EmailDeliveryError("Email backend did not send the message")
    except Exception as exc:
        ec.delete()
        logger.exception("Verification email delivery failed")
        raise EmailDeliveryError from exc


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def teachers(request):
    """Return the teacher choices available to a student."""
    if request.user.role != "student":
        return Response({"detail": "Зөвхөн сурагч багш сонгоно."}, status=403)
    qs = User.objects.filter(role="teacher", is_active=True).order_by("last_name", "first_name", "id")
    return Response(UserSerializer(qs, many=True, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def select_teacher(request):
    """Save a student's selected teacher."""
    if request.user.role != "student":
        return Response({"detail": "Зөвхөн сурагч багш сонгоно."}, status=403)
    teacher_id = request.data.get("teacher_id")
    if request.user.assignment_pending:
        return Response({"detail": "Reception must assign your teacher.", "assignment_pending": True}, status=400)
    teacher = User.objects.filter(pk=teacher_id, role="teacher", is_active=True).first()
    if not teacher:
        return Response({"teacher_id": "Идэвхтэй багш олдсонгүй."}, status=400)
    request.user.assigned_to = teacher
    request.user.save(update_fields=["assigned_to"])
    return Response(ProfileSerializer(request.user, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    s = RegisterSerializer(data=request.data)
    s.is_valid(raise_exception=True)
    d = s.validated_data
    user = User(
        username=d["email"], email=d["email"], role=d["role"], first_name=d["first_name"],
        last_name=d["last_name"], phone=d["phone"],
    )
    user.set_password(d["password"])
    user.goal = d.get("goal", "")
    user.birth_date = d.get("birth_date")
    user.gender = d.get("gender", "")
    user.trainer_required = d.get("trainer_required", True) if user.role == "member" else True
    user.assignment_pending = True
    user.save()
    for receptionist in User.objects.filter(role="reception", is_active=True):
        notify(receptionist, "Шинэ бүртгэлийн хүсэлт", f"{user.full_name} · {user.get_role_display()}", "assignment")
    try:
        send_code(user)
    except EmailDeliveryError:
        return Response(
            {
                "detail": "Бүртгэл үүслээ, гэхдээ код илгээж чадсангүй. Имэйл тохиргоог шалгаад кодоо дахин илгээнэ үү.",
                "email": user.email,
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({"detail": "Баталгаажуулах код имэйл рүү илгээгдлээ", "email": user.email}, status=201)


@api_view(["POST"])
@permission_classes([AllowAny])
def verify_email(request):
    email = (request.data.get("email") or "").lower()
    code = request.data.get("code") or ""
    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return Response({"detail": "Хэрэглэгч олдсонгүй"}, status=404)
    ec = user.email_codes.filter(code=code, used=False).order_by("-created_at").first()
    if not ec or not ec.valid():
        return Response({"detail": "Код буруу эсвэл хугацаа дууссан"}, status=400)
    ec.used = True
    ec.save()
    user.email_verified = True
    user.save()
    notify(user, "Тавтай морил!", f"Таны код: {user.code}. Ресепшинд очиж бүртгэлээ идэвхжүүлнэ үү.")
    return Response({"detail": "Имэйл баталгаажлаа", "code": user.code})


@api_view(["POST"])
@permission_classes([AllowAny])
def resend_code(request):
    user = User.objects.filter(email__iexact=request.data.get("email") or "").first()
    if user and not user.email_verified:
        try:
            send_code(user)
        except EmailDeliveryError:
            return Response(
                {"detail": "Код илгээж чадсангүй. Gmail SMTP тохиргоогоо шалгана уу."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
    return Response({"detail": "Код илгээгдлээ"})


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def me(request):
    if request.method == "PATCH":
        s = ProfileSerializer(request.user, data=request.data, partial=True, context={"request": request})
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)
    return Response(ProfileSerializer(request.user, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_credentials(request):
    """Нэвтрэх нэр, нууц үгээ солих (нэг удаагийн нууц үгээр орсон ажилтнуудад)."""
    u = request.user
    old = request.data.get("old_password", "")
    new = request.data.get("new_password", "")
    username = (request.data.get("username") or "").strip()
    if not u.check_password(old):
        return Response({"detail": "Хуучин нууц үг буруу"}, status=400)
    if new:
        if len(new) < 6:
            return Response({"detail": "Нууц үг дор хаяж 6 тэмдэгт"}, status=400)
        u.set_password(new)
    if username and username != u.username:
        if User.objects.filter(username__iexact=username).exclude(pk=u.pk).exists():
            return Response({"detail": "Энэ нэр бүртгэлтэй байна"}, status=400)
        u.username = username
    u.must_change_password = False
    u.save()
    return Response({"detail": "Шинэчлэгдлээ"})


class UserViewSet(viewsets.ModelViewSet):
    serializer_class = UserSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        u = self.request.user
        qs = User.objects.all().order_by("-date_joined")
        role = self.request.query_params.get("role")
        q = self.request.query_params.get("q")
        if role:
            qs = qs.filter(role=role)
        if q:
            q = q.strip()
            qs = qs.annotate(
                full_name_search=Concat("last_name", Value(" "), "first_name"),
                reverse_name_search=Concat("first_name", Value(" "), "last_name"),
            ).filter(
                Q(first_name__icontains=q)
                | Q(last_name__icontains=q)
                | Q(full_name_search__icontains=q)
                | Q(reverse_name_search__icontains=q)
                | Q(code__icontains=q)
                | Q(phone__icontains=q)
            )
        pending = self.request.query_params.get("assignment_pending")
        if pending is not None:
            qs = qs.filter(assignment_pending=pending.lower() in ("1", "true", "yes"))
        if u.role == "admin":
            return qs
        if u.role == "reception":
            # Reception manages gym members and school students, and needs to see
            # trainers/teachers (read-only list) to assign them.
            if role in ("trainer", "teacher"):
                return qs.filter(role=role, is_active=True)
            return qs.filter(role__in=("member", "student"))
        if u.role == "trainer":
            return qs.filter(role="member", assigned_to=u)
        if u.role == "teacher":
            return qs.filter(role="student", assigned_to=u)
        return qs.none()

    def check_perm(self, action):
        u = self.request.user
        if u.role == "admin":
            return
        if action == "create" and u.role == "reception":
            return
        if action in ("update", "partial_update") and u.role in ("reception", "trainer", "teacher"):
            return
        if action in ("list", "retrieve"):
            return
        from rest_framework.exceptions import PermissionDenied

        raise PermissionDenied("Эрх хүрэхгүй")

    def create(self, request, *args, **kwargs):
        self.check_perm("create")
        data = request.data.copy()
        role = data.get("role", "member")
        if request.user.role == "reception" and role not in ("member", "student"):
            from rest_framework.exceptions import ValidationError
            raise ValidationError({"role": "Ресепшин зөвхөн гишүүн, сурагч бүртгэнэ."})
        data["role"] = role
        if role in ("member", "student"):
            required = role == "student" or str(data.get("trainer_required", "true")).lower() not in ("false", "0", "no")
            if not required:
                data["assigned_to"] = None
            elif not data.get("assigned_to"):
                manager = auto_assignee(role)
                if not manager:
                    from rest_framework.exceptions import ValidationError
                    raise ValidationError({"assigned_to": "Оноож болох идэвхтэй дасгажуулагч/багш алга. Эхлээд дасгажуулагч/багш бүртгэнэ үү."})
                data["assigned_to"] = manager.pk
        s = self.get_serializer(data=data)
        s.is_valid(raise_exception=True)
        temp = secrets.token_urlsafe(6)
        user = User(**{k: v for k, v in s.validated_data.items() if k != "assigned_to"})
        user.username = user.email
        user.assigned_to = s.validated_data.get("assigned_to")
        user.assignment_pending = False
        user.email_verified = True
        user.must_change_password = True
        user.set_password(temp)
        user.save()
        send_mail(
            "Нэвтрэх мэдээлэл",
            f"Нэвтрэх нэр: {user.username}\nКод: {user.code}\nНэг удаагийн нууц үг: {temp}\nНэвтэрсний дараа солино уу.",
            None,
            [user.email],
            fail_silently=True,
        )
        audit(request.user, "user.create", f"{user.code} {user.full_name}")
        if user.role == "member" and user.assigned_to_id:
            notify(user.assigned_to, "Шинэ гишүүн оноогдлоо", user.full_name, "assign")
        out = UserSerializer(user).data
        out["temp_password"] = temp
        return Response(out, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        self.check_perm("update")
        instance = self.get_object()
        old_assigned_id = instance.assigned_to_id
        resp = super().update(request, *args, **kwargs)
        instance.refresh_from_db()
        if instance.assigned_to_id and instance.assigned_to_id != old_assigned_id:
            notify(instance.assigned_to, "Шинэ гишүүн оноогдлоо" if instance.role == "member" else "Шинэ сурагч оноогдлоо", instance.full_name, "assign")
        if instance.assignment_pending and (instance.assigned_to_id or not instance.trainer_required):
            instance.assignment_pending = False
            instance.save(update_fields=["assignment_pending"])
        audit(request.user, "user.update", str(kwargs.get("pk")))
        return resp

    def destroy(self, request, *args, **kwargs):
        if request.user.role != "admin":
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("Эрх хүрэхгүй")
        audit(request.user, "user.delete", str(kwargs.get("pk")))
        return super().destroy(request, *args, **kwargs)
