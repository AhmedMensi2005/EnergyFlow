from rest_framework import serializers
from authentication.models import Admin, Operator, User


class AdminCreateSerializer(serializers.Serializer):

    username = serializers.CharField()
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def create(self, validated_data):

        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"]
        )

        Admin.objects.create(
            user=user
        )

        return user


class OperatorCreateSerializer(serializers.Serializer):

    username = serializers.CharField()
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def create(self, validated_data):

        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"]
        )

        Operator.objects.create(
            user=user
        )

        return user


class UserSerializer(serializers.ModelSerializer):

    role = serializers.ReadOnlyField()

    date_ajout = serializers.SerializerMethodField()
    date_suppression = serializers.SerializerMethodField()

    class Meta:

        model = User

        fields = [
            "id",
            "username",
            "email",
            "role",
            "date_ajout",
            "date_suppression",
            "last_login",
        ]
        
    def get_date_ajout(self, obj):

        if hasattr(obj, "admin"):
            return obj.admin.date_ajout

        if hasattr(obj, "operator"):
            return obj.operator.date_ajout

        return obj.date_joined

    def get_date_suppression(self, obj):

        if hasattr(obj, "admin"):
            return obj.admin.date_suppression

        if hasattr(obj, "operator"):
            return obj.operator.date_suppression

        return None


class UserUpdateSerializer(serializers.ModelSerializer):

    class Meta:

        model = User

        fields = [
            "username"
        ]


class PasswordUpdateSerializer(serializers.Serializer):

    password = serializers.CharField(
        write_only=True
    )

    def update(self, instance, validated_data):

        instance.set_password(
            validated_data["password"]
        )

        instance.save()

        return instance


class ProfileUpdateSerializer(serializers.ModelSerializer):

    # Display names may contain spaces ("Admin Test"), unlike the
    # default Django username validator.
    username = serializers.CharField(
        max_length=150
    )

    class Meta:

        model = User

        fields = [
            "username"
        ]

    def validate_username(self, value):

        username = value.strip()

        if not username:

            raise serializers.ValidationError(
                "Username cannot be empty."
            )

        queryset = User.objects.filter(
            username__iexact=username
        )

        if self.instance:

            queryset = queryset.exclude(
                pk=self.instance.pk
            )

        if queryset.exists():

            raise serializers.ValidationError(
                "This username is already taken."
            )

        return username


class ProfilePasswordSerializer(serializers.Serializer):

    current_password = serializers.CharField(
        write_only=True
    )

    new_password = serializers.CharField(
        write_only=True,
        min_length=6
    )

    confirm_password = serializers.CharField(
        write_only=True
    )

    def validate_current_password(self, value):

        user = self.context["request"].user

        if not user.check_password(value):

            raise serializers.ValidationError(
                "Current password is incorrect."
            )

        return value

    def validate(self, data):

        if data["new_password"] != data["confirm_password"]:

            raise serializers.ValidationError(
                "New passwords do not match."
            )

        if data["current_password"] == data["new_password"]:

            raise serializers.ValidationError(
                "The new password must be different from the current one."
            )

        return data

    def save(self):

        user = self.context["request"].user

        user.set_password(
            self.validated_data["new_password"]
        )

        user.save(
            update_fields=["password"]
        )

        return user


class ForgotPasswordSerializer(serializers.Serializer):

    email = serializers.EmailField()

    def validate_email(self, value):

        if not User.objects.filter(email=value).exists():

            raise serializers.ValidationError(
                "No user with this email exists."
            )

        return value


class ResetPasswordSerializer(serializers.Serializer):

    password = serializers.CharField(
        write_only=True,
        min_length=6
    )

    password_confirm = serializers.CharField(
        write_only=True
    )

    def validate(self, data):

        if data["password"] != data["password_confirm"]:

            raise serializers.ValidationError(
                "Passwords do not match."
            )

        return data


class InviteUserSerializer(serializers.Serializer):

    email = serializers.EmailField()

    role = serializers.ChoiceField(
        choices=[
            ("ADMIN", "ADMIN"),
            ("OPERATEUR", "OPERATEUR")
        ]
    )