from django.conf import settings
from django.db import models

U = settings.AUTH_USER_MODEL


class Lesson(models.Model):
    KIND = [("video", "Видео"), ("practice", "Практик")]
    teacher = models.ForeignKey(U, on_delete=models.CASCADE, related_name="lessons_given")
    student = models.ForeignKey(U, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=200)
    kind = models.CharField(max_length=10, choices=KIND, default="video")
    date = models.DateField()
    time = models.TimeField(null=True, blank=True)
    video_url = models.URLField(blank=True)
    description = models.TextField(blank=True)
    done = models.BooleanField(default=False)

    class Meta:
        ordering = ["date", "time", "id"]


class Exam(models.Model):
    teacher = models.ForeignKey(U, on_delete=models.CASCADE, related_name="exams_given")
    title = models.CharField(max_length=200)
    date = models.DateField()
    max_score = models.PositiveIntegerField(default=100)
    pass_score = models.PositiveIntegerField(default=60)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-date"]


class ExamResult(models.Model):
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="results")
    student = models.ForeignKey(U, on_delete=models.CASCADE, related_name="exam_results")
    score = models.PositiveIntegerField(default=0)
    passed = models.BooleanField(default=False)

    class Meta:
        unique_together = ("exam", "student")


class Certificate(models.Model):
    student = models.ForeignKey(U, on_delete=models.CASCADE, related_name="certificates")
    exam = models.ForeignKey(Exam, null=True, on_delete=models.SET_NULL)
    issued_by = models.ForeignKey(U, null=True, on_delete=models.SET_NULL, related_name="+")
    number = models.CharField(max_length=30, unique=True, blank=True)
    note = models.TextField(blank=True)
    issued_at = models.DateField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.number:
            self.number = f"CERT-{(Certificate.objects.count() + 1):05d}"
        super().save(*args, **kwargs)
