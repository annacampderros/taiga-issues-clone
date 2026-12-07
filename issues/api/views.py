from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
    parser_classes
)
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework import status

from django.db import models
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.http import FileResponse

from datetime import datetime

from issues.authentication import ApiKeyAuthentication
from issues.permissions import IsAuthenticatedByAPIKey

from django.utils.text import slugify

from issues.models import (
    Issue,
    Comment,
    Attachment,
    IssueStatus,
    IssuePriority,
    IssueSeverity,
    IssueType,
    Tag
)

from .serializers import (
    IssueSerializer,
    MeSerializer,
    UserProfileSerializer,
    CommentSerializer,
    AttachmentSerializer,
    IssueStatusSerializer,
    IssuePrioritySerializer,
    IssueSeveritySerializer,
    IssueTypeSerializer,
    TagSerializer,
)

# =========================================================
# AUTH DECORATORS
# =========================================================

auth_decorators = [
    authentication_classes([ApiKeyAuthentication]),
    permission_classes([IsAuthenticatedByAPIKey]),
]


# =========================================================
# ISSUES
# =========================================================

@api_view(['GET', 'POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issues(request):

    if request.method == 'GET':

        queryset = Issue.objects.select_related(
            'status',
            'type',
            'severity',
            'priority',
            'created_by',
            'assignee'
        ).prefetch_related(
            'watchers',
            'tags'
        ).all()

        # search
        if request.GET.get('titol'):
            queryset = queryset.filter(
                title__icontains=request.GET.get('titol')
            )

        # enum filters
        for field in ['status', 'type', 'severity', 'priority']:

            inc = request.GET.getlist(f'inc_{field}')
            exc = request.GET.getlist(f'exc_{field}')

            if inc:
                queryset = queryset.filter(
                    **{f"{field}__key__in": inc}
                )

            if exc:
                queryset = queryset.exclude(
                    **{f"{field}__key__in": exc}
                )

        # user filters
        for field in ['assignee', 'created_by']:

            inc = request.GET.getlist(f'inc_{field}')
            exc = request.GET.getlist(f'exc_{field}')

            if inc:
                queryset = queryset.filter(
                    **{f"{field}_id__in": inc}
                )

            if exc:
                queryset = queryset.exclude(
                    **{f"{field}_id__in": exc}
                )

        order_param = request.GET.get('order', '-id')

        sorting_mapping = {
            'type': 'type__name',
            '-type': '-type__name',
            'severity': 'severity__name',
            '-severity': '-severity__name',
            'priority': 'priority__name',
            '-priority': '-priority__name',
            'status': 'status__name',
            '-status': '-status__name',
            'assignee': 'assignee__username',
            '-assignee': '-assignee__username',
            'id': 'id',
            '-id': '-id',
            'updated_at': 'updated_at',
            '-updated_at': '-updated_at',
        }

        django_order = sorting_mapping.get(order_param, '-id')
        queryset = queryset.order_by(django_order)

        return Response(
            IssueSerializer(queryset, many=True).data
        )

    serializer = IssueSerializer(data=request.data)

    if serializer.is_valid():
        serializer.save(created_by=request.user)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


# =========================================================
# BULK ISSUES
# =========================================================

@api_view(['POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issues_bulk(request):

    if not isinstance(request.data, list):
        return Response(
            {"error": "Expected a list"},
            status=status.HTTP_400_BAD_REQUEST
        )

    created = []
    errors = []

    for index, item in enumerate(request.data):

        serializer = IssueSerializer(data=item)

        if serializer.is_valid():

            issue = serializer.save(
                created_by=request.user
            )

            created.append(
                IssueSerializer(issue).data
            )

        else:
            errors.append({
                "index": index,
                "errors": serializer.errors
            })

    response_status = (
        status.HTTP_207_MULTI_STATUS
        if created and errors
        else status.HTTP_201_CREATED
        if created
        else status.HTTP_400_BAD_REQUEST
    )

    return Response({
        "created": created,
        "errors": errors
    }, status=response_status)


# =========================================================
# ISSUE DETAIL
# =========================================================

@api_view(['GET', 'PUT', 'DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_detail(request, id):

    issue = get_object_or_404(Issue, id=id)

    if request.method == 'GET':

        return Response(
            IssueSerializer(issue).data
        )

    if request.method == 'PUT':

        if issue.created_by != request.user:
            return Response(
                {"error": "Forbidden"},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = IssueSerializer(
            issue,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    if issue.created_by != request.user:
        return Response(
            {"error": "Forbidden"},
            status=status.HTTP_403_FORBIDDEN
        )

    issue.delete()

    return Response(
        status=status.HTTP_204_NO_CONTENT
    )


# =========================================================
# ISSUE ACTIONS
# =========================================================

@api_view(['POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def assign_user(request, id):

    issue = get_object_or_404(Issue, id=id)

    user_id = request.data.get("user_id")

    if not user_id:
        return Response(
            {"error": "user_id required"},
            status=status.HTTP_400_BAD_REQUEST
        )

    user = get_object_or_404(User, id=user_id)

    issue.assignee = user
    issue.save()

    return Response({
        "message": "assigned",
        "assignee": user.username
    })


@api_view(['POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def unassign_user(request, id):

    issue = get_object_or_404(Issue, id=id)

    issue.assignee = None
    issue.save()

    return Response({
        "message": "unassigned"
    })


@api_view(['POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def watch_issue(request, id):

    issue = get_object_or_404(Issue, id=id)

    user_id = request.data.get("user_id")

    # si no se pasa user_id -> usa usuario autenticado
    if user_id:
        user = get_object_or_404(User, id=user_id)
    else:
        user = request.user

    issue.watchers.add(user)

    return Response({
        "message": "watching",
        "watcher": user.username
    })


@api_view(['DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def unwatch_issue(request, id):

    issue = get_object_or_404(Issue, id=id)

    user_id = request.data.get("user_id")

    if user_id:
        user = get_object_or_404(User, id=user_id)
    else:
        user = request.user

    issue.watchers.remove(user)

    return Response({
        "message": "unwatched",
        "watcher": user.username
    })


@api_view(['PATCH'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def set_deadline(request, id):

    issue = get_object_or_404(Issue, id=id)

    if request.user not in [issue.created_by, issue.assignee]:
        return Response(
            {"error": "Forbidden"},
            status=status.HTTP_403_FORBIDDEN
        )

    deadline = request.data.get("deadline")

    if not deadline:
        return Response(
            {"error": "deadline required"},
            status=status.HTTP_400_BAD_REQUEST
        )

    try:

        issue.deadline = datetime.strptime(
            deadline,
            "%d-%m-%Y"
        ).date()

        issue.save()

        return Response({
            "message": "deadline updated"
        })

    except ValueError:

        return Response(
            {"error": "bad format use DD-MM-YYYY"},
            status=status.HTTP_400_BAD_REQUEST
        )


@api_view(['DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def delete_deadline(request, id):

    issue = get_object_or_404(Issue, id=id)

    if request.user not in [issue.created_by, issue.assignee]:
        return Response(
            {"error": "Forbidden"},
            status=status.HTTP_403_FORBIDDEN
        )

    issue.deadline = None
    issue.save()

    return Response({
        "message": "deadline removed"
    })


# =========================================================
# COMMENTS
# =========================================================

@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_comments(request, issue_id):
    """
    GET /issues/{id}/comments/
    Obtiene todos los comentarios asociados a una issue específica.
    """
    issue = get_object_or_404(Issue, id=issue_id)
    queryset = Comment.objects.filter(issue=issue).select_related('author__profile', 'issue')

    return Response(
        CommentSerializer(queryset, many=True).data
    )


@api_view(['POST'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def comments_root(request):
    """
    POST /comments/
    Crea un nuevo comentario pasándole la 'issue' (ID) y el 'body'.
    """
    serializer = CommentSerializer(data=request.data)
    if serializer.is_valid():
        # El autor se extrae automáticamente del token de autenticación
        serializer.save(author=request.user)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def comments_debug_all(request):
    """
    GET /comments/all/
    Endpoint de depuración para listar absolutamente todos los comentarios.
    """
    queryset = Comment.objects.all().select_related('author__profile', 'issue')
    return Response(
        CommentSerializer(queryset, many=True).data
    )


@api_view(['PATCH', 'DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def comment_detail(request, comment_id):
    """
    PATCH /comments/{id}/  -> Modifica el cuerpo del comentario
    DELETE /comments/{id}/ -> Elimina el comentario
    Solo permitido para el autor del comentario.
    """
    comment = get_object_or_404(Comment, id=comment_id)

    # Validación de seguridad: ¿Eres el dueño del comentario?
    if comment.author != request.user:
        return Response(
            {"message": "Forbidden (You can only modify your own comments)"},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'PATCH':
        # parcial=True permite actualizar solo el campo 'body' como pide OpenAPI
        serializer = CommentSerializer(
            comment,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save(is_edited=True)
            return Response(serializer.data)

        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    elif request.method == 'DELETE':
        comment.delete()
        return Response(
            status=status.HTTP_204_NO_CONTENT
        )


# =========================================================
# USERS
# =========================================================

@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def users(request):

    return Response([
        {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "full_name": f"{user.first_name} {user.last_name}".strip()
        }
        for user in User.objects.all()
    ])


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def user_profile(request, id):
    user = get_object_or_404(User, id=id)

    data = UserProfileSerializer(user.profile).data

    data['assigned_issues'] = Issue.objects.filter(assignee=user).count()
    data['comments'] = Comment.objects.filter(author=user).count()

    return Response(data)


# =========================================================
# PROFILE
# =========================================================

# =========================================================
# PROFILE (INCLUYE ESTADÍSTICAS Y MIS RECURSOS)
# =========================================================

@api_view(['GET', 'PUT'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
@parser_classes([MultiPartParser, FormParser])
def me(request):
    profile = request.user.profile

    if request.method == 'GET':
        data = MeSerializer(profile).data
        open_statuses = IssueStatus.objects.filter(is_closed=False)

        data['stats'] = {
            "assigned": Issue.objects.filter(assignee=request.user).count(),
            "watched": Issue.objects.filter(watchers=request.user).count(),
            "my_comments": Comment.objects.filter(author=request.user).count(),
            "created": Issue.objects.filter(created_by=request.user).count(),
            "total_issues": Issue.objects.count(),
            "open_issues": Issue.objects.filter(status__in=open_statuses).count(),
            "closed_issues": Issue.objects.exclude(status__in=open_statuses).count(),
        }
        return Response(data)

    serializer = MeSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(serializer.data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def my_assigned_issues(request):
    """Devuelve las issues asignadas al usuario autenticado"""
    queryset = Issue.objects.filter(assignee=request.user)
    return Response(IssueSerializer(queryset, many=True).data)


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def my_watched_issues(request):
    """Devuelve las issues que está observando el usuario autenticado"""
    queryset = Issue.objects.filter(watchers=request.user)
    return Response(IssueSerializer(queryset, many=True).data)


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def my_comments(request):
    """Devuelve todos los comentarios escritos por el usuario autenticado"""
    queryset = Comment.objects.filter(author=request.user)
    return Response(CommentSerializer(queryset, many=True).data)

# =========================================================
# ATTACHMENTS
# =========================================================

@api_view(['POST', 'GET', 'DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
@parser_classes([MultiPartParser, FormParser])
def attachments(request, id=None):
    if request.method == 'GET':
        if id is None:
            issue_id = request.query_params.get('issue')

            if issue_id:
                queryset = Attachment.objects.filter(issue_id=issue_id)
            else:
                queryset = Attachment.objects.all()

            serializer = AttachmentSerializer(queryset, many=True)
            return Response(serializer.data)

        else:
            attachment = get_object_or_404(Attachment, id=id)
            return FileResponse(
                attachment.file.open('rb'),
                as_attachment=True,
                filename=attachment.file.name.split('/')[-1]
            )

    if request.method == 'POST':
        serializer = AttachmentSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(uploaded_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'DELETE':
        if id is None:
            return Response({"detail": "ID required"}, status=status.HTTP_400_BAD_REQUEST)

        attachment = get_object_or_404(Attachment, id=id)
        if attachment.uploaded_by != request.user:
            return Response({"detail": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        attachment.file.delete(save=False)
        attachment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

# =========================================================
# USER EXTRA ENDPOINTS (SOLO ASSIGNED Y COMMENTS)
# =========================================================

@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def user_stats(request, id):

    user = get_object_or_404(User, id=id)

    # Filtrado estricto: Solo exponemos asignadas y comentarios
    return Response({
        "assigned_issues": Issue.objects.filter(
            assignee=user
        ).count(),

        "comments": Comment.objects.filter(
            author=user
        ).count(),
    })


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def user_assigned_issues(request, id):

    user = get_object_or_404(User, id=id)

    queryset = Issue.objects.filter(
        assignee=user
    )

    return Response(
        IssueSerializer(queryset, many=True).data
    )


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def user_comments(request, id):

    user = get_object_or_404(User, id=id)

    queryset = Comment.objects.filter(
        author=user
    )

    return Response(
        CommentSerializer(queryset, many=True).data
    )


# =========================================================
# OPEN ISSUES
# =========================================================

@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def open_issues(request):

    queryset = Issue.objects.filter(
        status__is_closed=False
    )

    return Response(
        IssueSerializer(queryset, many=True).data
    )



@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_statuses(request):
    return Response([
        {
            "id": s.id,
            "key": s.key,
            "name": s.name,
            "color": s.color,
            "is_closed": s.is_closed
        }
        for s in IssueStatus.objects.all()
    ])


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_priorities(request):
    return Response([
        {
            "id": p.id,
            "key": p.key,
            "name": p.name,
            "color": p.color
        }
        for p in IssuePriority.objects.all()
    ])


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_severities(request):
    return Response([
        {
            "id": s.id,
            "key": s.key,
            "name": s.name,
            "color": s.color
        }
        for s in IssueSeverity.objects.all()
    ])


@api_view(['GET'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def issue_types(request):
    return Response([
        {
            "id": t.id,
            "key": t.key,
            "name": t.name,
            "color": t.color
        }
        for t in IssueType.objects.all()
    ])


_SETTINGS_MAP = {
    'statuses': (IssueStatus, 'IssueStatusSerializer', True),
    'types': (IssueType, 'IssueTypeSerializer', True),
    'priorities': (IssuePriority, 'IssuePrioritySerializer', True),
    'severities': (IssueSeverity, 'IssueSeveritySerializer', True),
    'tags': (Tag, 'TagSerializer', False),
}

def _get_serializer_class(name):
    return globals().get(name)

def _swap_order(Model, instance, direction):
    current_order = getattr(instance, 'order', None)
    if current_order is None:
        return False
    if direction == 'up':
        adjacent = Model.objects.filter(order__lt=current_order).order_by('-order').first()
    else:
        adjacent = Model.objects.filter(order__gt=current_order).order_by('order').first()
    if adjacent:
        instance.order, adjacent.order = adjacent.order, instance.order
        instance.save()
        adjacent.save()
        return True
    return False


@api_view(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
@authentication_classes([ApiKeyAuthentication])
@permission_classes([IsAuthenticatedByAPIKey])
def settings_resource_manager(request, resource, pk=None):
    mapping = _SETTINGS_MAP.get(resource)
    if not mapping:
        return Response({"error": "unknown resource"}, status=status.HTTP_404_NOT_FOUND)

    Model, serializer_name, require_fallback = mapping
    Serializer = _get_serializer_class(serializer_name)
    if Serializer is None:
        return Response({"error": "serializer not found"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    if request.method == 'GET' and pk is None:
        queryset = Model.objects.all().order_by('order', 'id') if hasattr(Model, 'order') else Model.objects.all().order_by('id')
        return Response(Serializer(queryset, many=True).data)

    if request.method == 'POST' and pk is None:
        serializer = Serializer(data=request.data)
        if serializer.is_valid():
            if 'order' not in request.data and hasattr(Model, 'order'):
                max_order = Model.objects.aggregate(models.Max('order'))['order__max'] or 0
                serializer.save(order=max_order + 1)
            else:
                serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    obj = get_object_or_404(Model, id=pk)

    if request.method in ['PATCH', 'PUT'] and request.data.get('reorder') in ['up', 'down']:
        if _swap_order(Model, obj, request.data.get('reorder')):
            return Response({"message": "reordered"})
        return Response({"error": "cannot reorder"}, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'GET' and pk is not None:
        return Response(Serializer(obj).data)

    if request.method in ['PUT', 'PATCH']:
        serializer = Serializer(obj, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'DELETE':
        if require_fallback and hasattr(obj, 'issues') and obj.issues.exists():
            fallback_id = request.data.get('fallback_id') or request.query_params.get('fallback_id')
            if not fallback_id:
                return Response({"error": "fallback_id required because resource has related issues"}, status=status.HTTP_400_BAD_REQUEST)
            fallback = get_object_or_404(Model, id=fallback_id)
            obj.issues.all().update(**{resource[:-1].rstrip('y') + '': fallback} if False else {})
            if Model is IssueStatus:
                obj.issues.all().update(status=fallback)
            elif Model is IssueType:
                obj.issues.all().update(type=fallback)
            elif Model is IssuePriority:
                obj.issues.all().update(priority=fallback)
            elif Model is IssueSeverity:
                obj.issues.all().update(severity=fallback)
        try:
            obj.delete()
        except Exception:
            pass
        return Response(status=status.HTTP_204_NO_CONTENT)