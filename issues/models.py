import os
from django.db import models
from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth.models import User
import json
import os
import secrets

class Tag(models.Model):
    name = models.CharField(max_length=50, unique=True)
    color = models.CharField(max_length=7, default='#007bff')

    def __str__(self):
        return self.name

class IssueStatus(models.Model):
    key = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=60)
    color = models.CharField(max_length=7, default='#999999')
    order = models.PositiveIntegerField(default=0)
    is_default = models.BooleanField(default=False)
    is_closed = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name

class IssuePriority(models.Model):
    key = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=60)
    color = models.CharField(max_length=7, default='#999999')
    order = models.PositiveIntegerField(default=0)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name

class IssueSeverity(models.Model):
    key = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=60)
    color = models.CharField(max_length=7, default='#999999')
    order = models.PositiveIntegerField(default=0)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name

class IssueType(models.Model):
    key = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=60)
    color = models.CharField(max_length=7, default='#999999')
    order = models.PositiveIntegerField(default=0)
    is_default = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.name

class Issue(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField()
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_issues'
    )

    watchers = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        related_name='watched_issues',
        blank=True,
    )

    # Enumeracions
    type = models.ForeignKey(
        IssueType,
        on_delete=models.PROTECT,
        related_name="issues",
        null=True
    )
    severity = models.ForeignKey(
        IssueSeverity,
        on_delete=models.PROTECT,
        related_name="issues",
        null=True
    )
    priority = models.ForeignKey(
        IssuePriority,
        on_delete=models.PROTECT,
        related_name="issues",
        null=True
    )
    status = models.ForeignKey(
        IssueStatus,
        on_delete=models.PROTECT,
        related_name="issues",
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_issues'
    )

    # Organització
    tags = models.ManyToManyField(Tag, blank=True)

    deadline = models.DateField(null=True, blank=True)
    deadline_reason = models.TextField(blank=True, default='')

    # Informació automàtica
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"#{self.id} {self.title}"


class CustomFilter(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='custom_filters'
    )
    name = models.CharField(max_length=100)

    _query_params = models.TextField(default="{}")

    @property
    def query_params(self):
        try:
            return json.loads(self._query_params)
        except:
            return {}

    @query_params.setter
    def query_params(self, value):
        self._query_params = json.dumps(value)

    def __str__(self):
        return self.name

class Attachment(models.Model):
    issue = models.ForeignKey(Issue, on_delete=models.CASCADE, related_name='attachments')
    file = models.FileField(upload_to='attachments/')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return os.path.basename(self.file.name)

class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    bio = models.TextField(max_length=210, blank=True, null=True)
    test_field = models.BooleanField(default=False)

    api_key = models.CharField(max_length=50, unique=True, blank=True, null=True, db_index=True)

    def save(self, *args, **kwargs):
        if not self.api_key:
            while True:
                key = secrets.token_hex(24)
                if not UserProfile.objects.filter(api_key=key).exists():
                    self.api_key = key
                    break
        super().save(*args, **kwargs)


    def __str__(self):
            return f"Profile of {self.user.username}"

    @receiver(post_save, sender=User)
    def ensure_user_profile(sender, instance, created, **kwargs):
        profile, _ = UserProfile.objects.get_or_create(user=instance)

        if not profile.api_key:
            profile.save()

class Comment(models.Model):
    issue = models.ForeignKey(
        Issue,
        on_delete=models.CASCADE,
        related_name="comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="issue_comments",
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_edited = models.BooleanField(default=False)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self):
        return f"Comment #{self.id} on issue #{self.issue_id}"
