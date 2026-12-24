from django.db import transaction
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from accounts.models import User
from core.models import notify

from .models import Order, OrderItem, Product
from .serializers import OrderSerializer, ProductSerializer

STAFF = ("admin", "reception")


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        qs = Product.objects.all()
        cat = self.request.query_params.get("category")
        if cat:
            qs = qs.filter(category=cat)
        if self.request.user.role not in STAFF:
            qs = qs.filter(active=True)
        return qs

    def _staff(self):
        if self.request.user.role not in STAFF:
            raise PermissionDenied("Эрх хүрэхгүй")

    def perform_create(self, s):
        self._staff()
        s.save()

    def perform_update(self, s):
        self._staff()
        s.save()

    def perform_destroy(self, i):
        self._staff()
        i.delete()


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = Order.objects.prefetch_related("items__product").select_related("user")
        if self.request.user.role in STAFF:
            return qs
        return qs.filter(user=self.request.user)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        items = request.data.get("items") or []
        if not items:
            raise ValidationError("Сагс хоосон байна")
        order = Order.objects.create(user=request.user)
        total = 0
        for it in items:
            p = Product.objects.select_for_update().filter(pk=it.get("product"), active=True).first()
            qty = int(it.get("qty") or 1)
            if not p or qty < 1:
                raise ValidationError("Бүтээгдэхүүн олдсонгүй")
            if p.stock < qty:
                raise ValidationError(f"{p.name}: үлдэгдэл хүрэлцэхгүй ({p.stock})")
            p.stock -= qty
            p.save()
            OrderItem.objects.create(order=order, product=p, qty=qty, price=p.price)
            total += p.price * qty
        order.total = total
        order.save()
        for r in User.objects.filter(role="reception"):
            notify(r, "Шинэ захиалга", f"{request.user.full_name} · {total}₮", "order")
        return Response(OrderSerializer(order).data, status=201)

    @action(detail=True, methods=["post"])
    def set_status(self, request, pk=None):
        if request.user.role not in STAFF:
            raise PermissionDenied("Эрх хүрэхгүй")
        o = self.get_object()
        st = request.data.get("status")
        if st not in dict(Order.STATUS):
            raise ValidationError("Буруу төлөв")
        if st == "cancelled" and o.status != "cancelled":
            for it in o.items.all():
                it.product.stock += it.qty
                it.product.save()
        o.status = st
        o.save()
        return Response(OrderSerializer(o).data)
