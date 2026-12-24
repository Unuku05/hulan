from datetime import date, timedelta

from django.core.management.base import BaseCommand

from accounts.models import User
from core.models import notify
from gym.models import Membership


class Command(BaseCommand):
    help = "Хугацаа дуусах гэж буй (1 хоногийн өмнө) болон дууссан гишүүдэд мэдэгдэл илгээнэ. Өдөр бүр cron-оор ажиллуулна."

    def handle(self, *a, **o):
        today = date.today()
        n = 0
        for ms in Membership.objects.filter(end_date__in=[today + timedelta(days=1), today - timedelta(days=0)]).select_related("user"):
            notify(ms.user, "Гишүүнчлэлийн хугацаа дуусч байна", f"Дуусах огноо: {ms.end_date}", "expiry")
            for r in User.objects.filter(role="reception"):
                notify(r, "Гишүүний хугацаа дуусч байна", f"{ms.user.full_name} · {ms.end_date}", "expiry")
            n += 1
        self.stdout.write(f"{n} мэдэгдэл илгээгдлээ")
