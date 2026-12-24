from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from accounts import views as acc
from core import views as core
from gym import views as gym
from school import views as school
from shop import views as shop

router = DefaultRouter()
router.register("users", acc.UserViewSet, basename="user")
router.register("plans", gym.PlanViewSet, basename="plan")
router.register("lockers", gym.LockerViewSet, basename="locker")
router.register("attendance", gym.AttendanceViewSet, basename="attendance")
router.register("memberships", gym.MembershipViewSet, basename="membership")
router.register("payments", gym.PaymentRequestViewSet, basename="payment")
router.register("workouts", gym.WorkoutViewSet, basename="workout")
router.register("meals", gym.MealViewSet, basename="meal")
router.register("measurements", gym.MeasurementViewSet, basename="measurement")
router.register("lessons", school.LessonViewSet, basename="lesson")
router.register("exams", school.ExamViewSet, basename="exam")
router.register("exam-results", school.ExamResultViewSet, basename="examresult")
router.register("certificates", school.CertificateViewSet, basename="certificate")
router.register("products", shop.ProductViewSet, basename="product")
router.register("orders", shop.OrderViewSet, basename="order")
router.register("notifications", core.NotificationViewSet, basename="notification")
router.register("audit", core.AuditViewSet, basename="audit")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/login/", acc.LoginView.as_view()),
    path("api/auth/refresh/", TokenRefreshView.as_view()),
    path("api/auth/register/", acc.register),
    path("api/auth/verify/", acc.verify_email),
    path("api/auth/resend/", acc.resend_code),
    path("api/auth/me/", acc.me),
    path("api/auth/teachers/", acc.teachers),
    path("api/auth/select-teacher/", acc.select_teacher),
    path("api/auth/change-credentials/", acc.change_credentials),
    path("api/settings/", core.gym_settings),
    path("api/dashboard/", core.dashboard),
    path("api/reports/", core.reports),
    path("api/", include(router.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Production дээр зураг (media) Django-оор үйлчилнэ (жижиг ачаалалд хангалттай)
if not settings.DEBUG:
    from django.urls import re_path
    from django.views.static import serve

    urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]
