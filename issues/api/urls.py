from django.urls import path
from . import views

urlpatterns = [

    # =====================
    # ISSUES
    # =====================
    path("issues/", views.issues),
    path("issues/bulk/", views.issues_bulk),
    path("issues/<int:id>/", views.issue_detail),

    # ISSUE ACTIONS
    path("issues/<int:id>/assign/", views.assign_user),
    path("issues/<int:id>/unassign/", views.unassign_user),
    path("issues/<int:id>/watch/", views.watch_issue),
    path("issues/<int:id>/unwatch/", views.unwatch_issue),
    path("issues/<int:id>/deadline/", views.set_deadline),
    path("issues/<int:id>/deadline/delete/", views.delete_deadline),

    # COMMENTS
    path("issues/<int:issue_id>/comments/", views.issue_comments),
    path("comments/", views.comments_root),
    path("comments/all/", views.comments_debug_all),
    path("comments/my_comments/", views.my_comments),
    path("comments/<int:comment_id>/", views.comment_detail),

    # USERS
    path("users/", views.users),
    path("users/<int:id>/", views.user_profile),

    # USER EXTRA ENDPOINTS
    path("users/<int:id>/issues/assigned/", views.user_assigned_issues),
    path("users/<int:id>/comments/", views.user_comments),

    # PROFILE
    path("me/", views.me),
    path("me/issues/assigned/", views.my_assigned_issues),
    path("me/issues/watched/", views.my_watched_issues),
    path("me/comments/", views.my_comments),

    # ATTACHMENTS
    path("attachments/", views.attachments),
    path("attachments/<int:id>/", views.attachments),

    path("issue-statuses/", views.issue_statuses),
    path("issue-priorities/", views.issue_priorities),
    path("issue-severities/", views.issue_severities),
    path("issue-types/", views.issue_types),

    # SETTINGS
    path("settings/<str:resource>/", views.settings_resource_manager),
    path("settings/<str:resource>/<int:pk>/", views.settings_resource_manager),
]