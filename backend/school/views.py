from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError

from core.api import OwnedViewSet
from core.models import notify

from .models import Certificate, Exam, ExamResult, Lesson
from .serializers import CertificateSerializer, ExamResultSerializer, ExamSerializer, LessonSerializer


class LessonViewSet(OwnedViewSet):
    queryset = Lesson.objects.select_related("student")
    serializer_class = LessonSerializer
    owner_field = "student"
    owner_role = "student"
    manager_role = "teacher"
    write_roles = ("admin", "teacher")
    owner_can_create = False
    owner_edit_fields = ["done"]

    def save_new(self, serializer, **extra):
        serializer.save(teacher=self.request.user, **extra)
        les = serializer.instance
        notify(les.student, "Шинэ хичээл оноогдлоо", f"{les.date} · {les.title}", "lesson")


class ExamViewSet(viewsets.ModelViewSet):
    serializer_class = ExamSerializer

    def get_queryset(self):
        u = self.request.user
        qs = Exam.objects.all()
        if u.role == "teacher":
            return qs.filter(teacher=u)
        if u.role == "student" and u.assigned_to_id:
            return qs.filter(teacher_id=u.assigned_to_id)
        if u.role == "admin":
            return qs
        return qs.none()

    def _teacher(self):
        if self.request.user.role not in ("teacher", "admin"):
            raise PermissionDenied("Зөвхөн багш")

    def perform_create(self, s):
        self._teacher()
        exam = s.save(teacher=self.request.user)
        from accounts.models import User

        for st in User.objects.filter(role="student", assigned_to=self.request.user):
            notify(st, "Шинэ шалгалт", f"{exam.date} · {exam.title}", "exam")

    def perform_update(self, s):
        self._teacher()
        s.save()

    def perform_destroy(self, i):
        self._teacher()
        i.delete()


class ExamResultViewSet(viewsets.ModelViewSet):
    serializer_class = ExamResultSerializer
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_queryset(self):
        u = self.request.user
        qs = ExamResult.objects.select_related("exam", "student")
        if self.request.query_params.get("exam"):
            qs = qs.filter(exam_id=self.request.query_params["exam"])
        if self.request.query_params.get("passed"):
            qs = qs.filter(passed=True)
        if u.role == "admin":
            return qs
        if u.role == "teacher":
            return qs.filter(exam__teacher=u)
        if u.role == "student":
            return qs.filter(student=u)
        return qs.none()

    def _teacher(self):
        if self.request.user.role not in ("teacher", "admin"):
            raise PermissionDenied("Зөвхөн багш")

    def _check(self, exam, score):
        if score > exam.max_score:
            raise ValidationError("Оноо дээд оноогоос их байна")

    def perform_create(self, s):
        self._teacher()
        exam, score = s.validated_data["exam"], s.validated_data.get("score", 0)
        self._check(exam, score)
        r = s.save(passed=score >= exam.pass_score)
        notify(r.student, "Шалгалтын дүн", f"{exam.title}: {score}/{exam.max_score}", "exam")

    def perform_update(self, s):
        self._teacher()
        score = s.validated_data.get("score", s.instance.score)
        self._check(s.instance.exam, score)
        s.save(passed=score >= s.instance.exam.pass_score)


class CertificateViewSet(viewsets.ModelViewSet):
    serializer_class = CertificateSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        u = self.request.user
        qs = Certificate.objects.select_related("student", "exam", "issued_by")
        if u.role == "admin":
            return qs
        if u.role == "teacher":
            return qs.filter(student__assigned_to=u)
        if u.role == "student":
            return qs.filter(student=u)
        return qs.none()

    def perform_create(self, s):
        if self.request.user.role not in ("teacher", "admin"):
            raise PermissionDenied("Зөвхөн багш")
        student, exam = s.validated_data["student"], s.validated_data.get("exam")
        if exam and not ExamResult.objects.filter(exam=exam, student=student, passed=True).exists():
            raise ValidationError("Сурагч энэ шалгалтад тэнцээгүй байна")
        c = s.save(issued_by=self.request.user)
        notify(c.student, "Сертификат олгогдлоо", c.number, "certificate")
