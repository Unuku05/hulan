from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied


class OwnedViewSet(viewsets.ModelViewSet):
    """Эзэмшигчээр (гишүүн/сурагч) хязгаарлагдсан ViewSet.

    owner_field   — эзэмшигч хэрэглэгчийн талбар (жш: "member", "student")
    owner_role    — эзэмшигчийн дүр ("member"/"student")
    manager_role  — тухайн эзэмшигчийг хариуцдаг дүр ("trainer"/"teacher")
    write_roles   — үүсгэх/засах эрхтэй дүрүүд (owner өөрөө орно)
    owner_can_create / owner_can_edit — эзэмшигч өөрөө үүсгэх/засах эсэх
    """

    owner_field = "member"
    owner_role = "member"
    manager_role = "trainer"
    read_roles = ("admin",)
    write_roles = ("admin", "trainer")
    owner_can_create = True
    owner_can_edit = True
    owner_edit_fields = None  # None бол бүх талбар, жагсаалт бол зөвхөн тэдгээр

    def get_queryset(self):
        u = self.request.user
        qs = self.queryset.all()
        member_id = self.request.query_params.get("member") or self.request.query_params.get("student")
        if member_id:
            qs = qs.filter(**{f"{self.owner_field}_id": member_id})
        date = self.request.query_params.get("date")
        if date and hasattr(self.queryset.model, "date"):
            qs = qs.filter(date=date)
        if u.role == "admin" or u.role in self.read_roles:
            return qs
        if u.role == self.owner_role:
            return qs.filter(**{self.owner_field: u})
        if u.role == self.manager_role:
            return qs.filter(**{f"{self.owner_field}__assigned_to": u})
        return qs.none()

    def _check_owner_target(self, serializer):
        u = self.request.user
        target = serializer.validated_data.get(self.owner_field)
        if u.role == self.manager_role and target is not None and target.assigned_to_id != u.id:
            raise PermissionDenied("Энэ хүн таны хариуцсан биш байна")

    def perform_create(self, serializer):
        u = self.request.user
        if u.role == self.owner_role:
            if not self.owner_can_create:
                raise PermissionDenied("Эрх хүрэхгүй")
            self.save_new(serializer, **{self.owner_field: u})
        elif u.role in self.write_roles:
            self._check_owner_target(serializer)
            self.save_new(serializer)
        else:
            raise PermissionDenied("Эрх хүрэхгүй")

    def save_new(self, serializer, **extra):
        if hasattr(serializer.Meta.model, "created_by"):
            extra["created_by"] = self.request.user
        serializer.save(**extra)

    def perform_update(self, serializer):
        u = self.request.user
        if u.role == self.owner_role:
            if not self.owner_can_edit:
                raise PermissionDenied("Эрх хүрэхгүй")
            if self.owner_edit_fields is not None:
                bad = set(serializer.validated_data) - set(self.owner_edit_fields)
                # Өөрийн үүсгэсэн зүйлийг бүхэлд нь засаж болно
                if bad and getattr(serializer.instance, "created_by_id", None) != u.id:
                    raise PermissionDenied("Зөвхөн хийсэн эсэхийг тэмдэглэнэ")
            serializer.save(**{self.owner_field: u})
        elif u.role in self.write_roles or u.role == "admin":
            serializer.save()
        else:
            raise PermissionDenied("Эрх хүрэхгүй")

    def perform_destroy(self, instance):
        u = self.request.user
        if u.role == "admin" or u.role in self.write_roles:
            return instance.delete()
        if u.role == self.owner_role and getattr(instance, "created_by_id", None) == u.id:
            return instance.delete()
        raise PermissionDenied("Эрх хүрэхгүй")
