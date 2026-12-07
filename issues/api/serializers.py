from django.contrib.auth.models import User
from rest_framework import serializers
from issues.models import Issue, Tag, UserProfile, Comment, Attachment, IssueStatus, IssuePriority, IssueSeverity, IssueType
from django.utils.text import slugify

class IssueSerializer(serializers.ModelSerializer):
    created_by = serializers.ReadOnlyField(source='created_by.username')
    created_by_id = serializers.ReadOnlyField(source='created_by.id')

    assignee_username = serializers.ReadOnlyField(source='assignee.username')

    class Meta:
        model = Issue
        fields = [
            'id',
            'title',
            'description',
            'assignee',
            'assignee_username',
            'status',
            'priority',
            'severity',
            'type',
            'tags',
            'deadline',
            'created_by',
            'created_by_id',
            'created_at',
            'updated_at'
        ]

        extra_kwargs = {
            'description': {'required': False, 'allow_blank': True},
            'assignee': {'required': False, 'allow_null': True},
            'status': {'required': False},
            'priority': {'required': False, 'allow_null': True},
            'severity': {'required': False, 'allow_null': True},
            'type': {'required': False, 'allow_null': True},
            'tags': {'required': False},
            'deadline': {'required': False, 'allow_null': True},
        }



    def create(self, validated_data):
        # Assignar valors per defecte (estil Taiga)
        validated_data.setdefault(
            'status',
            IssueStatus.objects.filter(is_default=True).first()
        )

        validated_data.setdefault(
            'priority',
            IssuePriority.objects.filter(is_default=True).first()
        )

        validated_data.setdefault(
            'severity',
            IssueSeverity.objects.filter(is_default=True).first()
        )

        validated_data.setdefault(
            'type',
            IssueType.objects.filter(is_default=True).first()
        )

        # description per defecte buida
        validated_data.setdefault('description', '')

        return super().create(validated_data)


class MeSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    class Meta:
        model = UserProfile
        fields = ['username', 'avatar', 'bio']


class UserProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username')
    id = serializers.IntegerField(source='user.id', read_only=True)

    class Meta:
        model = UserProfile
        fields = ['id', 'username', 'avatar', 'bio']

class CommentAuthorSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'avatar_url']

    def get_avatar_url(self, obj):
        try:
            if hasattr(obj, 'profile') and obj.profile.avatar:
                return obj.profile.avatar.url
        except ValueError:
            pass
        return None


class CommentSerializer(serializers.ModelSerializer):
    author = CommentAuthorSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'issue', 'author', 'body', 'created_at', 'updated_at', 'is_edited']
        read_only_fields = ['id', 'author', 'created_at', 'updated_at', 'is_edited']

class AttachmentSerializer(serializers.ModelSerializer):
    uploaded_by = serializers.ReadOnlyField(source='uploaded_by.username')

    class Meta:
        model = Attachment
        fields = ['id', 'issue', 'file', 'uploaded_by', 'uploaded_at']

    def validate_file(self, value):
        limit = 5 * 1024 * 1024
        if value.size > limit:
            raise serializers.ValidationError("El fitxer és massa gran (màxim 5MB).")
        return value

class BaseSettingSerializer(serializers.ModelSerializer):
    def _ensure_unique_key(self, Model, key_base, exclude_id=None):
        slug = key_base or slugify(self.initial_data.get('name', ''))
        original = slug
        counter = 1
        qs = Model.objects
        while qs.filter(key=slug).exclude(id=exclude_id).exists():
            slug = f"{original}-{counter}"
            counter += 1
        return slug

    def create(self, validated_data):
        Model = self.Meta.model
        if not validated_data.get('key'):
            validated_data['key'] = self._ensure_unique_key(Model, slugify(validated_data.get('name', '')))
        return super().create(validated_data)

    def update(self, instance, validated_data):
        Model = self.Meta.model
        if 'name' in validated_data and not validated_data.get('key'):
            slug = slugify(validated_data.get('name'))
            validated_data['key'] = self._ensure_unique_key(Model, slug, exclude_id=instance.id)
        return super().update(instance, validated_data)


class IssueStatusSerializer(BaseSettingSerializer):
    class Meta:
        model = IssueStatus
        fields = ['id', 'key', 'name', 'color', 'order', 'is_default', 'is_closed']


class IssueTypeSerializer(BaseSettingSerializer):
    class Meta:
        model = IssueType
        fields = ['id', 'key', 'name', 'color', 'order', 'is_default']


class IssuePrioritySerializer(BaseSettingSerializer):
    class Meta:
        model = IssuePriority
        fields = ['id', 'key', 'name', 'color', 'order', 'is_default']


class IssueSeveritySerializer(BaseSettingSerializer):
    class Meta:
        model = IssueSeverity
        fields = ['id', 'key', 'name', 'color', 'order', 'is_default']


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'color']
