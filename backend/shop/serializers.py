from rest_framework import serializers

from .models import Order, OrderItem, Product


class ProductSerializer(serializers.ModelSerializer):
    sold_out = serializers.BooleanField(read_only=True)

    class Meta:
        model = Product
        fields = ["id", "name", "category", "price", "stock", "image", "description", "active", "sold_out"]


class OrderItemSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "product", "name", "qty", "price"]
        read_only_fields = ["price"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = Order
        fields = ["id", "user", "user_name", "status", "total", "created_at", "items"]
        read_only_fields = ["user", "status", "total"]
