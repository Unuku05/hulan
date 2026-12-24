from django.conf import settings
from django.db import models

U = settings.AUTH_USER_MODEL


class Product(models.Model):
    CATS = [("supplement", "Нэмэлт бүтээгдэхүүн"), ("clothing", "Хувцас хэрэгсэл"), ("drink", "Ус ундаа")]
    name = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=CATS, default="supplement")
    price = models.DecimalField(max_digits=12, decimal_places=0)
    stock = models.PositiveIntegerField(default=0)
    image = models.ImageField(upload_to="products/", null=True, blank=True)
    description = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["category", "name"]

    @property
    def sold_out(self):
        return self.stock <= 0


class Order(models.Model):
    STATUS = [("new", "Шинэ"), ("paid", "Төлөгдсөн"), ("done", "Хүлээлгэн өгсөн"), ("cancelled", "Цуцлагдсан")]
    user = models.ForeignKey(U, on_delete=models.CASCADE, related_name="orders")
    status = models.CharField(max_length=10, choices=STATUS, default="new")
    total = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    qty = models.PositiveIntegerField(default=1)
    price = models.DecimalField(max_digits=12, decimal_places=0)
