from rest_framework.permissions import BasePermission


def roles(*allowed):
    class _P(BasePermission):
        def has_permission(self, request, view):
            u = request.user
            return bool(u and u.is_authenticated and (u.role in allowed or u.role == "admin"))

    _P.__name__ = "Roles_" + "_".join(allowed)
    return _P
