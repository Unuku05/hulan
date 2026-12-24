from rest_framework import serializers

from .models import Certificate, Exam, ExamResult, Lesson


class LessonSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)

    class Meta:
        model = Lesson
        fields = ["id", "teacher", "student", "student_name", "title", "kind", "date", "time", "video_url", "description", "done"]
        read_only_fields = ["teacher"]


class ExamSerializer(serializers.ModelSerializer):
    my_result = serializers.SerializerMethodField()

    class Meta:
        model = Exam
        fields = ["id", "teacher", "title", "date", "max_score", "pass_score", "description", "my_result"]
        read_only_fields = ["teacher"]

    def get_my_result(self, obj):
        u = self.context["request"].user
        if u.role != "student":
            return None
        r = obj.results.filter(student=u).first()
        return {"score": r.score, "passed": r.passed} if r else None


class ExamResultSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    student_code = serializers.CharField(source="student.code", read_only=True)
    exam_title = serializers.CharField(source="exam.title", read_only=True)
    has_certificate = serializers.SerializerMethodField()

    class Meta:
        model = ExamResult
        fields = ["id", "exam", "exam_title", "student", "student_name", "student_code", "score", "passed", "has_certificate"]
        read_only_fields = ["passed"]

    def get_has_certificate(self, obj):
        return Certificate.objects.filter(student=obj.student, exam=obj.exam).exists()


class CertificateSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    exam_title = serializers.CharField(source="exam.title", read_only=True, default="")
    issued_by_name = serializers.CharField(source="issued_by.full_name", read_only=True, default="")

    class Meta:
        model = Certificate
        fields = ["id", "student", "student_name", "exam", "exam_title", "number", "note", "issued_at", "issued_by_name"]
        read_only_fields = ["number", "issued_at"]
