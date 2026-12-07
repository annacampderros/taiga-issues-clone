from django.shortcuts import render, redirect
from django.contrib.auth.models import User
from django.shortcuts import get_object_or_404
from django.core.exceptions import PermissionDenied
from django.contrib.auth.decorators import login_required
from django.utils.dateparse import parse_datetime
from django.db.models import Count, Q
from .models import Issue, CustomFilter, Tag, Attachment, Comment, IssueStatus
from django import forms
from .models import UserProfile
from .models import Issue, CustomFilter, Tag, Attachment, Comment, IssueStatus, IssueType, IssueSeverity, IssuePriority
from datetime import date, timedelta
from datetime import datetime, timedelta
import json
import requests

def get_status_choices():
    return list(IssueStatus.objects.order_by("order", "id"))

def get_type_choices():
    return list(IssueType.objects.order_by("order", "id"))

def get_severity_choices():
    return list(IssueSeverity.objects.order_by("order", "id"))

def get_priority_choices():
    return list(IssuePriority.objects.order_by("order", "id"))

def get_default_status():
    return (
        IssueStatus.objects.filter(is_default=True)
        .order_by("order", "id")
        .first()
        or IssueStatus.objects.order_by("order", "id").first()
    )

def get_default_type():
    return (
        IssueType.objects.filter(is_default=True).order_by("order", "id").first()
        or IssueType.objects.order_by("order", "id").first()
    )

def get_default_severity():
    return (
        IssueSeverity.objects.filter(is_default=True).order_by("order", "id").first()
        or IssueSeverity.objects.order_by("order", "id").first()
    )

def get_default_priority():
    return (
        IssuePriority.objects.filter(is_default=True).order_by("order", "id").first()
        or IssuePriority.objects.order_by("order", "id").first()
    )

@login_required
def one_issue(request, id):
    issue = get_object_or_404(Issue.objects.select_related("status"), id=id)
    assignable_users = User.objects.order_by("username")
    status_choices = get_status_choices()

    if request.method == "POST":

        action = request.POST.get('action')

        if action == "toggle_comments_order":
            current_order = request.session.get('comments_order', 'older')
            new_order = 'recent' if current_order == 'older' else 'older'
            request.session['comments_order'] = new_order
            return redirect("one_issue", id=issue.id)

        elif action == "assign_to_me":
            issue.assignee = request.user
            issue.save()
            return redirect("one_issue", id=issue.id)

        elif action == "assign_user":
            assignee_id = request.POST.get("assignee_id")
            if assignee_id:
                issue.assignee = get_object_or_404(User, id=assignee_id)
            else:
                issue.assignee = None
            issue.save()
            return redirect("one_issue", id=issue.id)

        elif action == "unassign":
            issue.assignee = None
            issue.save()
            return redirect("one_issue", id=issue.id)

        elif action == "add_watcher":
            watcher_id = request.POST.get("watcher_id")
            if watcher_id:
                watcher = get_object_or_404(User, id=watcher_id)
                issue.watchers.add(watcher)
            return redirect("one_issue", id=issue.id)

        elif action == "toggle_watch":
            if issue.watchers.filter(id=request.user.id).exists():
                issue.watchers.remove(request.user)
            else:
                issue.watchers.add(request.user)
            return redirect("one_issue", id=issue.id)

        elif action == "remove_watcher":
            watcher_id = request.POST.get("watcher_id")
            if watcher_id:
                watcher = get_object_or_404(User, id=watcher_id)
                issue.watchers.remove(watcher)
            return redirect("one_issue", id=issue.id)

        elif action == "set_deadline":
            quick_days = request.POST.get("quick_days")
            if quick_days:
                try:
                    days = int(quick_days)
                    issue.deadline = date.today() + timedelta(days=days)
                    if "deadline_reason" in request.POST:
                        issue.deadline_reason = request.POST.get("deadline_reason", "").strip()
                    issue.save()
                except ValueError:
                    pass
            else:
                deadline_raw = request.POST.get("deadline")
                if deadline_raw:
                    try:
                        issue.deadline = date.fromisoformat(deadline_raw)
                        if "deadline_reason" in request.POST:
                            issue.deadline_reason = request.POST.get("deadline_reason", "").strip()
                        issue.save()
                    except ValueError:
                        pass
            return redirect("one_issue", id=issue.id)

        elif action == "remove_deadline":
            issue.deadline = None
            issue.deadline_reason = ""
            issue.save()
            return redirect("one_issue", id=issue.id)

        # ----------- ACCIONS QUE REQUEREIXEN SER CREADOR DE LA ISSUE -----------
        if issue.created_by is None or request.user != issue.created_by:
            raise PermissionDenied("You do not have permission to modify this issue.")

        elif action == 'delete':
            issue.delete()
            return redirect('issues_list')

        elif action == 'edit_title':
            issue.title = request.POST.get('subject', issue.title)
            issue.save()
            return redirect('one_issue', id=issue.id)

        elif action == 'edit_desc':
            issue.description = request.POST.get('description', issue.description)
            issue.save()
            return redirect('one_issue', id=issue.id)

        elif action == 'edit_type':
            type_id = request.POST.get('type')
            if type_id:
                issue.type_id = type_id
                issue.save()
            return redirect('one_issue', id=issue.id)

        elif action == 'edit_severity':
            severity_id = request.POST.get('severity')
            if severity_id:
                issue.severity_id = severity_id
                issue.save()
            return redirect('one_issue', id=issue.id)

        elif action == 'edit_priority':
            priority_id = request.POST.get('priority')
            if priority_id:
                issue.priority_id = priority_id
                issue.save()
            return redirect('one_issue', id=issue.id)

        elif action == 'edit_status':
            status_id = request.POST.get("status_id")
            if status_id:
                issue.status = get_object_or_404(IssueStatus, id=status_id)
                issue.save()
            return redirect("one_issue", id=issue.id)

    watchers = list(issue.watchers.all())
    for i, watcher in enumerate(watchers):
        if watcher.id == request.user.id:
            watchers.insert(0, watchers.pop(i))
            break

    comments_order = request.session.get("comments_order", "older")

    # CONNEXIO AMB LA NOVA API REST PER A OBTENIR ELS COMENTARIS DE LA ISSUE
    api_key = request.user.profile.api_key if hasattr(request.user, 'profile') else ""
    headers = {"X-API-KEY": api_key}

    url_api = request.build_absolute_uri(f"/api/issues/{issue.id}/comments/")
    if "onrender.com" in url_api and url_api.startswith("http://"):
        url_api = url_api.replace("http://", "https://")

    try:
        response = requests.get(url_api, headers=headers, timeout=10)
        if response.status_code == 200:
            comments = response.json()
        else:
            comments = []
    except Exception:
        comments = []

    for c in comments:
            if c.get("created_at"):
                c["created_at"] = parse_datetime(c["created_at"])
            if c.get("updated_at"):
                c["updated_at"] = parse_datetime(c["updated_at"])

    if comments_order == "recent":
        comments = sorted(comments, key=lambda c: c.get('id', 0), reverse=True)
    else:
        comments = sorted(comments, key=lambda c: c.get('id', 0))


    context = {
        'issue': issue,
        'assignable_users': assignable_users,
        'watchers': watchers,
        'is_watching': issue.watchers.filter(id=request.user.id).exists(),
        'type_choices': get_type_choices(),
        'severity_choices': get_severity_choices(),
        'priority_choices': get_priority_choices(),
        'status_choices': status_choices,
        'comments': comments,
    }

    return render(request, 'issues/one_issue.html', context)

@login_required
def new_issue(request):
    users_list = User.objects.all()

    status_choices = get_status_choices()
    type_choices = get_type_choices()
    severity_choices = get_severity_choices()
    priority_choices = get_priority_choices()

    tags_data = []

    if request.method == "POST":
        titol_rebut = request.POST.get('subject')
        descripcio_rebut = request.POST.get('description')
        status_rebut = request.POST.get('status')
        type_rebut = request.POST.get('type')
        severity_rebut = request.POST.get('severity')
        priority_rebut = request.POST.get('priority')
        assignee_id = request.POST.get('assignee_id')
        deadline_rebut = request.POST.get('deadline')
        deadline_reason_rebut = request.POST.get('deadline_reason')
        quick_days = request.POST.get('quick_days')
        action = request.POST.get('action',"")
        clear_deadline = request.POST.get('clear_deadline')
        tag_names = request.POST.getlist('tag_names')
        tag_colors = request.POST.getlist('tag_colors')

        tags_data = [{'name': n, 'color': c} for n, c in zip(tag_names, tag_colors)]

        render_context = {
            'users_list': users_list,
            'status_choices': status_choices,
            'type_choices': type_choices,
            'severity_choices': severity_choices,
            'priority_choices': priority_choices,
            'subject_val': titol_rebut,
            'description_val': descripcio_rebut,
            'status_val': status_rebut,
            'type_val': type_rebut,
            'severity_val': severity_rebut,
            'priority_val': priority_rebut,
            'assignee_val': assignee_id,
            'deadline_reason_val': deadline_reason_rebut,
            'tags_list': tags_data,
        }

        if quick_days:
            nova_data = (datetime.now() + timedelta(days=int(quick_days))).strftime('%Y-%m-%d')
            render_context.update({'deadline_val': nova_data, 'show_deadline_modal': True})
            return render(request, 'issues/new_issue.html', render_context)

        elif clear_deadline:
            render_context.update({'deadline_val': '', 'show_deadline_modal': False})
            return render(request, 'issues/new_issue.html', render_context)

        elif action == "save_date":
            render_context.update({'deadline_val': deadline_rebut, 'show_deadline_modal': False})
            return render(request, 'issues/new_issue.html', render_context)

        if action.startswith("remove_tag_"):
            try:
                index = int(action.split('_')[-1])
                if 0 <= index < len(tags_data):
                    tags_data.pop(index)
            except (ValueError, IndexError):
                pass
            render_context['tags_list'] = tags_data
            return render(request, 'issues/new_issue.html', render_context)

        elif action == "add_tag_slot":
            tags_data.append({'name': '', 'color': '#007bff'})
            render_context['tags_list'] = tags_data
            return render(request, 'issues/new_issue.html', render_context)

        else:
            status_obj = IssueStatus.objects.filter(id=status_rebut).first() or get_default_status()
            type_obj = IssueType.objects.filter(id=type_rebut).first() or get_default_type()
            severity_obj = IssueSeverity.objects.filter(id=severity_rebut).first() or get_default_severity()
            priority_obj = IssuePriority.objects.filter(id=priority_rebut).first() or get_default_priority()

            nova_incidencia = Issue(
                title=titol_rebut,
                description=descripcio_rebut,
                created_by=request.user,
                status=status_obj,
                priority=priority_obj,
                severity=severity_obj,
                type=type_obj,
                deadline=deadline_rebut if deadline_rebut else None,
                deadline_reason=deadline_reason_rebut
            )

            if assignee_id == str(request.user.id) or assignee_id == "me":
                nova_incidencia.assignee = request.user
            elif assignee_id:
                nova_incidencia.assignee_id = assignee_id

            nova_incidencia.save()
            files = request.FILES.getlist('attachments')
            for f in files:
                Attachment.objects.create(
                    issue=nova_incidencia,
                    file=f,
                    uploaded_by=request.user
                )

            for tag in tags_data:
                if tag['name'].strip():
                    tag_obj, _ = Tag.objects.get_or_create(
                        name=tag['name'].strip(),
                        defaults={'color': tag['color']}
                    )
                    nova_incidencia.tags.add(tag_obj)

            return redirect('issues_list')

    return render(request, 'issues/new_issue.html', {
        'users_list': users_list,
        'status_choices': get_status_choices(),
        'type_choices': get_type_choices(),
        'severity_choices': get_severity_choices(),
        'priority_choices': get_priority_choices(),
        'tags_list': [],
    })

@login_required
def issues_list(request):
    status_choices = get_status_choices()
    base_qs = Issue.objects.select_related("status").all()

    saved_filters = CustomFilter.objects.filter(user=request.user)

    def get_counts_dict(field):
        qs = base_qs.values(f"{field}__key").annotate(total=Count('id'))
        return {str(item[f"{field}__key"]).upper().replace('-', '_'): item['total'] for item in qs if item[f"{field}__key"]}
    counts = {
        'type': get_counts_dict('type'),
        'severity': get_counts_dict('severity'),
        'priority': get_counts_dict('priority'),
        'created_by': {str(k): v for k, v in Issue.objects.values_list('created_by').annotate(total=Count('id'))},
        'assignee': {str(k): v for k, v in Issue.objects.values_list('assignee').annotate(total=Count('id'))},
    }

    users_list = User.objects.annotate(
        count_created=Count(
            'created_issues',
            filter=Q(created_issues__in=base_qs),
            distinct=True
        ),
        count_assigned=Count(
            'assigned_issues',
            filter=Q(assigned_issues__in=base_qs),
            distinct=True
        )
    )

    status_filters = [
        {
            "key": status.key,
            "name": status.name,
            "color": status.color,
            "count": base_qs.filter(status=status).count(),
        }
        for status in status_choices
    ]
    type_filters = [
        {
            "key": t.key,
            "name": t.name,
            "color": t.color,
            "count": base_qs.filter(type=t).count(),
        }
        for t in get_type_choices()
    ]
    severity_filters = [
        {
            "key": s.key,
            "name": s.name,
            "color": s.color,
            "count": base_qs.filter(severity=s).count(),
        }
        for s in get_severity_choices()
    ]
    priority_filters = [
        {
            "key": p.key,
            "name": p.name,
            "color": p.color,
            "count": base_qs.filter(priority=p).count(),
        }
        for p in get_priority_choices()
    ]

    order_by = request.GET.get('order', '-id')
    incidencies = Issue.objects.select_related(
            'type', 'severity', 'priority', 'status', 'created_by', 'assignee'
        ).order_by(order_by)
    fields = ['type', 'severity', 'priority', 'status', 'created_by', 'assignee']
    active_inc = {field: [] for field in fields}
    active_exc = {field: [] for field in fields}

    for field in fields:
        inc_vals = [v for v in request.GET.getlist(f'inc_{field}') if v and v != '[]']
        exc_vals = [v for v in request.GET.getlist(f'exc_{field}') if v and v != '[]']

        if field in ["status", "type", "severity", "priority"]:
            if inc_vals:
                incidencies = incidencies.filter(**{f"{field}__key__in": inc_vals})
                active_inc[field] = inc_vals

            if exc_vals:
                incidencies = incidencies.exclude(**{f"{field}__key__in": exc_vals})
                active_exc[field] = exc_vals

            continue

        if inc_vals:
            clean_inc = [v.strip("[]'\"") for v in inc_vals]
            db_vals = [v.upper().replace('-', '_') for v in clean_inc]
            incidencies = incidencies.filter(**{f"{field}__in": db_vals})
            active_inc[field] = clean_inc

        if exc_vals:
            clean_exc = [v.strip("[]'\"") for v in exc_vals]
            db_vals = [v.upper().replace('-', '_') for v in clean_exc]
            incidencies = incidencies.exclude(**{f"{field}__in": db_vals})
            active_exc[field] = clean_exc

    active_assignees = users_list.filter(id__in=active_inc['assignee'])
    active_creators = users_list.filter(id__in=active_inc['created_by'])
    unassigned_count = base_qs.filter(assignee__isnull=True).count()

    has_inc = any(active_inc.values())
    has_exc = any(active_exc.values())

    search_query = request.GET.get('q')
    if search_query:
        incidencies = incidencies.filter(title__icontains=search_query)

    current_mode = request.GET.get('mode', 'inc')

    total_filters_count = sum(len(v) for v in active_inc.values()) + sum(len(v) for v in active_exc.values())

    context = {
        'issues': incidencies,
        'query': search_query,
        'active_inc': active_inc,
        'active_exc': active_exc,
        'has_inc': has_inc,
        'has_exc': has_exc,
        'active_inc_json': json.dumps(active_inc),
        'active_exc_json': json.dumps(active_exc),
        'saved_filters': saved_filters,
        'current_mode': current_mode,
        'counts': counts,
        'total_filters_count': total_filters_count,
        'status_choices': status_choices,
        'status_filters': status_filters,
        'type_filters': type_filters,
        'severity_filters': severity_filters,
        'priority_filters': priority_filters,
        'users_list': users_list,
        'unassigned_count': unassigned_count,
    }

    return render(request, 'issues/issues_list.html', context)

@login_required
def update_assignee(request, issue_id):
    if request.method == 'POST':
        user_id = request.POST.get('user_id')
        issue = get_object_or_404(Issue, id=issue_id)

        if user_id:
            new_user = get_object_or_404(User, id=user_id)
            issue.assignee = new_user
        else:
            issue.assignee = None

        issue.save()

    return redirect(request.META.get('HTTP_REFERER', 'issues_list'))

@login_required
def update_status(request, issue_id):
    if request.method == "POST":
        issue = get_object_or_404(Issue, id=issue_id)
        new_status_id = request.POST.get("new_status_id")
        if new_status_id:
            issue.status = get_object_or_404(IssueStatus, id=new_status_id)
            issue.save()

    return redirect(request.META.get('HTTP_REFERER', 'issues_list'))

@login_required
def save_filter(request):
    if request.method == "POST":
        name = request.POST.get('filter_name')
        inc = json.loads(request.POST.get('active_inc', '{}'))
        exc = json.loads(request.POST.get('active_exc', '{}'))

        if name:
            CustomFilter.objects.create(
                user=request.user,
                name=name,
                query_params={'inc': inc, 'exc': exc}
            )
    return redirect(request.META.get('HTTP_REFERER', '/'))

@login_required
def delete_filter(request, filter_id):
    f = get_object_or_404(CustomFilter, id=filter_id)
    f.delete()
    return redirect(request.META.get('HTTP_REFERER', '/'))

def profile_page(request,  username):
    profile_user = get_object_or_404(User.objects.select_related('profile'), username=username)
    order_by = request.GET.get('order', '-id')
    issues = Issue.objects.filter(
        assignee=profile_user,
        status__is_closed=False
    ).order_by(order_by)

    return render(request, 'issues/profile_page.html', {
        'profile_user': profile_user,
        'issues': issues,
        'status_choices': get_status_choices()
    })

@login_required
def watched_issues(request, username):
    user = get_object_or_404(User, username=username)
    order_by = request.GET.get('order', '-id')
    issues = Issue.objects.filter(
        watchers=user,
        status__is_closed=False
    ).order_by(order_by)

    return render(request, 'issues/profile_page.html', {
        'profile_user': user,
        'issues': issues,
        'status_choices': get_status_choices()
    })

@login_required
def comments(request, username):
    user = get_object_or_404(User, username=username)

    if request.method == "POST":

        action = request.POST.get('action')
        if action == "toggle_comments_order":
            current_order = request.session.get('comments_order', 'older')
            new_order = 'recent' if current_order == 'older' else 'older'
            request.session['comments_order'] = new_order
            return redirect("comments", username=user.username)

    comments_order = request.session.get("comments_order", "older")

    comments = user.issue_comments.select_related("author").all()
    if comments_order == "recent":
        comments = comments.order_by("-created_at", "-id")
    else:
        comments = comments.order_by("created_at", "id")

    return render(request, 'issues/comments.html', {
        'profile_user': user,
        'comments': comments,
    })

@login_required
def add_attachment(request, issue_id):
    if request.method == 'POST' and request.FILES.get('file'):
        issue = get_object_or_404(Issue, id=issue_id)
        Attachment.objects.create(
            issue=issue,
            file=request.FILES['file'],
            uploaded_by=request.user
        )
    return redirect('one_issue', id=issue_id)

@login_required
def delete_attachment(request, attachment_id):
    attachment = get_object_or_404(Attachment, id=attachment_id)
    id_issue = attachment.issue.id
    if attachment.uploaded_by == request.user:
        attachment.delete()
    return redirect('one_issue', id=id_issue)

@login_required
def comment_add(request, issue_id):
    if request.method != "POST":
        return redirect("one_issue", id=issue_id)

    body = request.POST.get("body", "").strip()

    if body:
        api_key = request.user.profile.api_key if hasattr(request.user, 'profile') else ""
        headers = {
            "X-API-KEY": api_key,
            "Content-Type": "application/json"
        }

        url_api = request.build_absolute_uri("/api/comments/")
        if "onrender.com" in url_api and url_api.startswith("http://"):
            url_api = url_api.replace("http://", "https://")

        data = {
            "issue": issue_id,
            "body": body
        }

        try:
            requests.post(url_api, headers=headers, json=data, timeout=10)
        except requests.exceptions.RequestException:
            pass

    return redirect("one_issue", id=issue_id)


@login_required
def comment_edit(request, issue_id, comment_id):
    if request.method != "POST":
        return redirect("one_issue", id=issue_id)

    body = request.POST.get("body", "").strip()

    if body:
        api_key = request.user.profile.api_key if hasattr(request.user, 'profile') else ""
        headers = {
            "X-API-KEY": api_key,
            "Content-Type": "application/json"
        }

        url_api = request.build_absolute_uri(f"/api/comments/{comment_id}/")
        if "onrender.com" in url_api and url_api.startswith("http://"):
            url_api = url_api.replace("http://", "https://")
        data = {"body": body}

        try:
            response = requests.patch(url_api, headers=headers, json=data, timeout=10)

            if response.status_code == 403:
                raise PermissionDenied("You cannot edit this comment.")

        except requests.exceptions.RequestException:
            pass

    return redirect("one_issue", id=issue_id)

@login_required
def comment_delete(request, issue_id, comment_id):
    if request.method != "POST":
        return redirect("one_issue", id=issue_id)

    api_key = request.user.profile.api_key if hasattr(request.user, 'profile') else ""
    headers = {"X-API-KEY": api_key}

    url_api = request.build_absolute_uri(f"/api/comments/{comment_id}/")
    if "onrender.com" in url_api and url_api.startswith("http://"):
        url_api = url_api.replace("http://", "https://")

    try:
        response = requests.delete(url_api, headers=headers, timeout=10)

        if response.status_code == 403:
            raise PermissionDenied("You cannot delete this comment.")

    except requests.exceptions.RequestException:
        pass

    return redirect("one_issue", id=issue_id)

@login_required
def settings_statuses(request):
    from django.utils.text import slugify
    statuses = IssueStatus.objects.all().order_by('order', 'id')
    color_palette = [
        '#666666', '#d33d3d', '#3098dc', '#6699ff', '#8f5be5', '#b347b7', '#f25181',
        '#d351cf', '#f19e38', '#f2b535', '#24c97c', '#1bcfa8', '#2f3b48', '#556578'
    ]

    context = {
        'statuses': statuses,
        'show_new_form': request.GET.get('new') == '1',
        'editing_id': int(request.GET.get('edit', 0)) if request.GET.get('edit') and request.GET['edit'].isdigit() else 0,
        'color_palette': color_palette,
        'default_color': '#999999',
    }
    return render(request, 'issues/settings_statuses.html', context)

@login_required
def status_create(request):
    if request.method == 'POST':
        from django.utils.text import slugify
        name = request.POST.get('name')

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and color_hex != '#999999' and len(color_hex) >= 4 and color_hex.startswith('#'):
            color = color_hex
        else:
            color = color_radio or '#999999'

        slug = slugify(name)

        original_slug = slug
        counter = 1
        while IssueStatus.objects.filter(key=slug).exists():
            slug = f"{original_slug}-{counter}"
            counter += 1

        IssueStatus.objects.create(
            name=name,
            key=slug,
            color=color,
        )
    return redirect('settings_statuses')

@login_required
def status_update(request, status_id):
    if request.method == 'POST':
        from django.utils.text import slugify
        status = get_object_or_404(IssueStatus, id=status_id)
        name = request.POST.get('name')
        if name:
            status.name = name
            slug = slugify(name)
            original_slug = slug
            counter = 1
            while IssueStatus.objects.filter(key=slug).exclude(id=status_id).exists():
                slug = f"{original_slug}-{counter}"
                counter += 1
            status.key = slug

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and (color_hex != status.color) and len(color_hex) >= 4 and color_hex.startswith('#'):
            status.color = color_hex
        elif color_radio and (color_radio != status.color):
            status.color = color_radio

        order_str = request.POST.get('order')
        if order_str and order_str.isdigit():
            status.order = int(order_str)

        status.save()
    return redirect('settings_statuses')

@login_required
def status_delete(request, status_id):
    if request.method == 'POST':
        status = get_object_or_404(IssueStatus, id=status_id)
        if IssueStatus.objects.count() > 1:
            fallback_id = request.POST.get('fallback_id')
            if status.issues.exists() and fallback_id:
                fallback = get_object_or_404(IssueStatus, id=fallback_id)
                status.issues.all().update(status=fallback)
            try:
                status.delete()
            except Exception as e:
                pass
    return redirect('settings_statuses')

@login_required
def settings_types(request):
    from django.utils.text import slugify
    types = IssueType.objects.all().order_by('order', 'id')
    color_palette = [
        '#666666', '#d33d3d', '#3098dc', '#6699ff', '#8f5be5', '#b347b7', '#f25181',
        '#d351cf', '#f19e38', '#f2b535', '#24c97c', '#1bcfa8', '#2f3b48', '#556578'
    ]

    context = {
        'types': types,
        'show_new_form': request.GET.get('new') == '1',
        'editing_id': int(request.GET.get('edit', 0)) if request.GET.get('edit') and request.GET['edit'].isdigit() else 0,
        'color_palette': color_palette,
        'default_color': '#999999',
    }
    return render(request, 'issues/settings_types.html', context)

@login_required
def type_create(request):
    if request.method == 'POST':
        from django.utils.text import slugify
        name = request.POST.get('name')

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and color_hex != '#999999' and len(color_hex) >= 4 and color_hex.startswith('#'):
            color = color_hex
        else:
            color = color_radio or '#999999'

        slug = slugify(name)

        original_slug = slug
        counter = 1
        while IssueType.objects.filter(key=slug).exists():
            slug = f"{original_slug}-{counter}"
            counter += 1

        IssueType.objects.create(
            name=name,
            key=slug,
            color=color,
        )
    return redirect('settings_types')

@login_required
def type_update(request, type_id):
    if request.method == 'POST':
        from django.utils.text import slugify
        stype = get_object_or_404(IssueType, id=type_id)

        # Check reordering request first
        reorder_dir = request.POST.get('reorder')
        if reorder_dir in ['up', 'down']:
            current_order = stype.order
            if reorder_dir == 'up':
                adjacent = IssueType.objects.filter(order__lt=current_order).order_by('-order').first()
            else:
                adjacent = IssueType.objects.filter(order__gt=current_order).order_by('order').first()

            if adjacent:
                # swap orders
                stype.order, adjacent.order = adjacent.order, stype.order
                stype.save()
                adjacent.save()
            return redirect('settings_types')

        name = request.POST.get('name')
        if name:
            stype.name = name
            slug = slugify(name)
            original_slug = slug
            counter = 1
            while IssueType.objects.filter(key=slug).exclude(id=type_id).exists():
                slug = f"{original_slug}-{counter}"
                counter += 1
            stype.key = slug

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and (color_hex != stype.color) and len(color_hex) >= 4 and color_hex.startswith('#'):
            stype.color = color_hex
        elif color_radio and (color_radio != stype.color):
            stype.color = color_radio

        order_str = request.POST.get('order')
        if order_str and order_str.isdigit():
            stype.order = int(order_str)

        stype.save()
    return redirect('settings_types')

@login_required
def type_delete(request, type_id):
    if request.method == 'POST':
        stype = get_object_or_404(IssueType, id=type_id)
        if IssueType.objects.count() > 1:
            fallback_id = request.POST.get('fallback_id')
            if stype.issues.exists() and fallback_id:
                fallback = get_object_or_404(IssueType, id=fallback_id)
                stype.issues.all().update(type=fallback)
            try:
                stype.delete()
            except Exception as e:
                pass
    return redirect('settings_types')

@login_required
def settings_priorities(request):
    from django.utils.text import slugify
    priorities = IssuePriority.objects.all().order_by('order', 'id')
    color_palette = [
        '#666666', '#d33d3d', '#3098dc', '#6699ff', '#8f5be5', '#b347b7', '#f25181',
        '#d351cf', '#f19e38', '#f2b535', '#24c97c', '#1bcfa8', '#2f3b48', '#556578'
    ]

    context = {
        'priorities': priorities,
        'show_new_form': request.GET.get('new') == '1',
        'editing_id': int(request.GET.get('edit', 0)) if request.GET.get('edit') and request.GET['edit'].isdigit() else 0,
        'color_palette': color_palette,
        'default_color': '#999999',
    }
    return render(request, 'issues/settings_priorities.html', context)

@login_required
def priority_create(request):
    if request.method == 'POST':
        from django.utils.text import slugify
        name = request.POST.get('name')

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and color_hex != '#999999' and len(color_hex) >= 4 and color_hex.startswith('#'):
            color = color_hex
        else:
            color = color_radio or '#999999'

        slug = slugify(name)

        original_slug = slug
        counter = 1
        while IssuePriority.objects.filter(key=slug).exists():
            slug = f"{original_slug}-{counter}"
            counter += 1

        IssuePriority.objects.create(
            name=name,
            key=slug,
            color=color,
        )
    return redirect('settings_priorities')

@login_required
def priority_update(request, priority_id):
    if request.method == 'POST':
        from django.utils.text import slugify
        spriority = get_object_or_404(IssuePriority, id=priority_id)

        # Check reordering request first
        reorder_dir = request.POST.get('reorder')
        if reorder_dir in ['up', 'down']:
            current_order = spriority.order
            if reorder_dir == 'up':
                adjacent = IssuePriority.objects.filter(order__lt=current_order).order_by('-order').first()
            else:
                adjacent = IssuePriority.objects.filter(order__gt=current_order).order_by('order').first()

            if adjacent:
                spriority.order, adjacent.order = adjacent.order, spriority.order
                spriority.save()
                adjacent.save()
            return redirect('settings_priorities')

        name = request.POST.get('name')
        if name:
            spriority.name = name
            slug = slugify(name)
            original_slug = slug
            counter = 1
            while IssuePriority.objects.filter(key=slug).exclude(id=priority_id).exists():
                slug = f"{original_slug}-{counter}"
                counter += 1
            spriority.key = slug

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and (color_hex != spriority.color) and len(color_hex) >= 4 and color_hex.startswith('#'):
            spriority.color = color_hex
        elif color_radio and (color_radio != spriority.color):
            spriority.color = color_radio

        order_str = request.POST.get('order')
        if order_str and order_str.isdigit():
            spriority.order = int(order_str)

        spriority.save()
    return redirect('settings_priorities')

@login_required
def priority_delete(request, priority_id):
    if request.method == 'POST':
        spriority = get_object_or_404(IssuePriority, id=priority_id)
        if IssuePriority.objects.count() > 1:
            fallback_id = request.POST.get('fallback_id')
            if spriority.issues.exists() and fallback_id:
                fallback = get_object_or_404(IssuePriority, id=fallback_id)
                spriority.issues.all().update(priority=fallback)
            try:
                spriority.delete()
            except Exception as e:
                pass
    return redirect('settings_priorities')

@login_required
def settings_severities(request):
    from django.utils.text import slugify
    severities = IssueSeverity.objects.all().order_by('order', 'id')
    color_palette = [
        '#666666', '#d33d3d', '#3098dc', '#6699ff', '#8f5be5', '#b347b7', '#f25181',
        '#d351cf', '#f19e38', '#f2b535', '#24c97c', '#1bcfa8', '#2f3b48', '#556578'
    ]

    context = {
        'severities': severities,
        'show_new_form': request.GET.get('new') == '1',
        'editing_id': int(request.GET.get('edit', 0)) if request.GET.get('edit') and request.GET['edit'].isdigit() else 0,
        'color_palette': color_palette,
        'default_color': '#999999',
    }
    return render(request, 'issues/settings_severities.html', context)

@login_required
def severity_create(request):
    if request.method == 'POST':
        from django.utils.text import slugify
        name = request.POST.get('name')

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and color_hex != '#999999' and len(color_hex) >= 4 and color_hex.startswith('#'):
            color = color_hex
        else:
            color = color_radio or '#999999'

        slug = slugify(name)

        original_slug = slug
        counter = 1
        while IssueSeverity.objects.filter(key=slug).exists():
            slug = f"{original_slug}-{counter}"
            counter += 1

        IssueSeverity.objects.create(
            name=name,
            key=slug,
            color=color,
        )
    return redirect('settings_severities')

@login_required
def severity_update(request, severity_id):
    if request.method == 'POST':
        from django.utils.text import slugify
        sseverity = get_object_or_404(IssueSeverity, id=severity_id)

        # Check reordering request
        reorder_dir = request.POST.get('reorder')
        if reorder_dir in ['up', 'down']:
            current_order = sseverity.order
            if reorder_dir == 'up':
                adjacent = IssueSeverity.objects.filter(order__lt=current_order).order_by('-order').first()
            else:
                adjacent = IssueSeverity.objects.filter(order__gt=current_order).order_by('order').first()

            if adjacent:
                sseverity.order, adjacent.order = adjacent.order, sseverity.order
                sseverity.save()
                adjacent.save()
            return redirect('settings_severities')

        name = request.POST.get('name')
        if name:
            sseverity.name = name
            slug = slugify(name)
            original_slug = slug
            counter = 1
            while IssueSeverity.objects.filter(key=slug).exclude(id=severity_id).exists():
                slug = f"{original_slug}-{counter}"
                counter += 1
            sseverity.key = slug

        color_radio = request.POST.get('color')
        color_hex = request.POST.get('color_hex')

        if color_hex and (color_hex != sseverity.color) and len(color_hex) >= 4 and color_hex.startswith('#'):
            sseverity.color = color_hex
        elif color_radio and (color_radio != sseverity.color):
            sseverity.color = color_radio

        order_str = request.POST.get('order')
        if order_str and order_str.isdigit():
            sseverity.order = int(order_str)

        sseverity.save()
    return redirect('settings_severities')

@login_required
def severity_delete(request, severity_id):
    if request.method == 'POST':
        sseverity = get_object_or_404(IssueSeverity, id=severity_id)
        if IssueSeverity.objects.count() > 1:
            fallback_id = request.POST.get('fallback_id')
            if sseverity.issues.exists() and fallback_id:
                fallback = get_object_or_404(IssueSeverity, id=fallback_id)
                sseverity.issues.all().update(severity=fallback)
            try:
                sseverity.delete()
            except Exception as e:
                pass
    return redirect('settings_severities')

@login_required
def settings_tags(request):
    tags = Tag.objects.all().order_by('name')

    context = {
        'tags': tags,
        'show_new_form': request.GET.get('new') == '1',
        'editing_id': int(request.GET.get('edit', 0)) if request.GET.get('edit', '').isdigit() else 0,
        'color_palette': ['#d33d3d', '#3098dc', '#24c97c', '#f19e38', '#666666'], # Simplificada
        'default_color': '#999999',
    }
    return render(request, 'issues/settings_tags.html', context)

@login_required
def tag_create(request):
    if request.method == 'POST':
        name = request.POST.get('name')
        color = request.POST.get('color_hex') or request.POST.get('color') or '#999999'

        if name:
            Tag.objects.create(name=name, color=color)

    return redirect('settings_tags')

@login_required
def tag_update(request, tag_id):
    tag_obj = get_object_or_404(Tag, id=tag_id)
    if request.method == 'POST':
        name = request.POST.get('name')
        color = request.POST.get('color_hex') or request.POST.get('color')

        if name:
            tag_obj.name = name
        if color:
            tag_obj.color = color
        tag_obj.save()

    return redirect('settings_tags')

@login_required
def tag_delete(request, tag_id):
    if request.method == 'POST':
        tag_obj = get_object_or_404(Tag, id=tag_id)
        tag_obj.delete()
    return redirect('settings_tags')

@login_required
def bulk_insert_issues(request):
    if request.method == "POST":
        bulk_data = request.POST.get('bulk_text', '').strip()

        if bulk_data:
            lines = bulk_data.splitlines()
            issues_to_create = []

            def_status = get_default_status()
            def_type = get_default_type()
            def_severity = get_default_severity()
            def_priority = get_default_priority()

            for line in lines:
                title = line.strip()
                if title:
                    issues_to_create.append(
                        Issue(
                            title=title,
                            description="",
                            created_by=request.user,
                            status=def_status,
                            type=def_type,
                            severity=def_severity,
                            priority=def_priority,
                        )
                    )

            if issues_to_create:
                Issue.objects.bulk_create(issues_to_create)

    return redirect('issues_list')


class UserProfileForm(forms.ModelForm):
    class Meta:
        model = UserProfile
        fields = ['bio', 'avatar']
        widgets = {
            'bio': forms.Textarea(attrs={'rows': 4, 'placeholder': 'Tell us something about you'}),
            'avatar': forms.FileInput(),
        }

@login_required
def edit_profile(request):
    profile, created = UserProfile.objects.get_or_create(user=request.user)

    if request.method == 'POST':
        if 'clear_avatar' in request.POST:
            profile.avatar.delete(save=False) # Esborra el fitxer de GCS
            profile.avatar = None
            profile.save()
            return redirect('edit_profile')

        form = UserProfileForm(request.POST, request.FILES, instance=profile)
        if form.is_valid():
            form.save()
            return redirect('profile_page', username=request.user.username)
    else:
        form = UserProfileForm(instance=profile)

    return render(request, 'edit_profile.html', {'form': form})
