from django.contrib import admin
from .models import Issue, Tag, IssueStatus, IssuePriority, IssueSeverity, IssueType, UserProfile

@admin.register(Issue)
class IssueAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'type', 'status', 'priority', 'assignee', 'created_at')
    list_filter = ('type', 'status', 'priority', 'severity')
    search_fields = ('title', 'description')
    filter_horizontal = ('tags',)

@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ('name',)

@admin.register(IssueStatus)
class IssueStatusAdmin(admin.ModelAdmin):
    # Posem el 'name' primer perquè sigui l'enllaç, i l'order després per editar-lo
    list_display = ('name', 'key', 'order', 'is_default', 'is_closed')
    list_editable = ('order', 'is_default', 'is_closed')

@admin.register(IssuePriority)
class IssuePriorityAdmin(admin.ModelAdmin):
    list_display = ('name', 'key', 'order', 'is_default')
    list_editable = ('order', 'is_default')

@admin.register(IssueSeverity)
class IssueSeverityAdmin(admin.ModelAdmin):
    list_display = ('name', 'key', 'order', 'is_default')
    list_editable = ('order', 'is_default')

@admin.register(IssueType)
class IssueTypeAdmin(admin.ModelAdmin):
    list_display = ('name', 'key', 'order', 'is_default')
    list_editable = ('order', 'is_default')

@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'bio')