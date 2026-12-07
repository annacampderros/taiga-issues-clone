from django.urls import path
from . import views
from django.views.generic import RedirectView

urlpatterns = [
    path('', views.issues_list, name='issues_list'),
    path('new/', views.new_issue, name='new_issue'),
    path('<int:id>/', views.one_issue, name='one_issue'),
    path('<int:issue_id>/add_attachment/', views.add_attachment, name='add_attachment'),
    path('attachment/<int:attachment_id>/delete/', views.delete_attachment, name='delete_attachment'),
    path('profile/edit/', views.edit_profile, name='edit_profile'),
    path('profile/<str:username>/', views.profile_page, name='profile_page'),
    path('profile/watched/<str:username>/', views.watched_issues, name='watched_issues'),
    path('profile/comments/<str:username>/', views.comments, name='comments'),
    path('issues/update_status/<int:issue_id>/', views.update_status, name='update_status'),
    path('filters/save/', views.save_filter, name='save_filter'),
    path('issues/<int:issue_id>/assignee/', views.update_assignee, name='update_assignee'),
    path('filters/delete/<int:filter_id>/', views.delete_filter, name='delete_filter'),
    path('<int:issue_id>/comments/add/', views.comment_add, name='comment_add'),
    path('<int:issue_id>/comments/<int:comment_id>/edit/', views.comment_edit, name='comment_edit'),
    path('<int:issue_id>/comments/<int:comment_id>/delete/', views.comment_delete, name='comment_delete'),
    path('settings/statuses/', views.settings_statuses, name='settings_statuses'),
    path('settings/statuses/create/', views.status_create, name='status_create'),
    path('settings/statuses/<int:status_id>/update/', views.status_update, name='status_update'),
    path('settings/statuses/<int:status_id>/delete/', views.status_delete, name='status_delete'),

    path('settings/types/', views.settings_types, name='settings_types'),
    path('settings/types/create/', views.type_create, name='type_create'),
    path('settings/types/<int:type_id>/update/', views.type_update, name='type_update'),
    path('settings/types/<int:type_id>/delete/', views.type_delete, name='type_delete'),

    path('settings/priorities/', views.settings_priorities, name='settings_priorities'),
    path('settings/priorities/create/', views.priority_create, name='priority_create'),
    path('settings/priorities/<int:priority_id>/update/', views.priority_update, name='priority_update'),
    path('settings/priorities/<int:priority_id>/delete/', views.priority_delete, name='priority_delete'),

    path('settings/severities/', views.settings_severities, name='settings_severities'),
    path('settings/severities/create/', views.severity_create, name='severity_create'),
    path('settings/severities/<int:severity_id>/update/', views.severity_update, name='severity_update'),
    path('settings/severities/<int:severity_id>/delete/', views.severity_delete, name='severity_delete'),

    path('settings/tags/', views.settings_tags, name='settings_tags'),
    path('settings/tags/create/', views.tag_create, name='tag_create'),
    path('settings/tags/<int:tag_id>/update/', views.tag_update, name='tag_update'),
    path('settings/tags/<int:tag_id>/delete/', views.tag_delete, name='tag_delete'),
    path('issues/bulk-insert/', views.bulk_insert_issues, name='bulk_insert_issues'),
]