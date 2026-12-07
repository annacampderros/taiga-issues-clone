import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

function IssueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [issue, setIssue] = useState(null);

  // Metadades
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [severities, setSeverities] = useState([]);
  const [types, setTypes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  // Comentaris
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Estats per a l'edició inline de comentaris (#231)
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentBody, setEditCommentBody] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // --- ESTATS PER EDICIÓ INLINE DE L'ISSUE ---
  const [activeField, setActiveField] = useState(null);

  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editPriority, setEditPriority] = useState('');
  const [editSeverity, setEditSeverity] = useState('');
  const [editType, setEditType] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editDescription, setEditDescription] = useState('');

  // --- ESTATS PER A L'ELIMINACIÓ DE L'ISSUE (#221) ---
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const safeGet = async (url) => {
          try {
            const res = await api.get(url);
            return res.data;
          } catch (err) {
            console.warn(`Loading error [${url}]:`, err.message);
            return null;
          }
        };

        const [
          issueData,
          commentsData,
          statusesData,
          prioritiesData,
          severitiesData,
          typesData,
          usersData
        ] = await Promise.all([
          safeGet(`/issues/${id}/`),
          safeGet(`/issues/${id}/comments/`), // Endpoint correcte (#230)
          safeGet('/issue-statuses/'),
          safeGet('/issue-priorities/'),
          safeGet('/issue-severities/'),
          safeGet('/issue-types/'),
          safeGet('/users/')
        ]);

        if (!issueData) throw new Error("The issue was not found.");

        setIssue(issueData);
        setComments(Array.isArray(commentsData) ? commentsData : []);
        setStatuses(statusesData || []);
        setPriorities(prioritiesData || []);
        setSeverities(severitiesData || []);
        setTypes(typesData || []);
        setUsersList(usersData || []);

        sincronizarFormulario(issueData);

      } catch (err) {
        console.error(`Error loading issue #${id}:`, err);
        setError(`The issue with ID #${id} could not be found or you do not have permissions.`);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const sincronizarFormulario = (data) => {
    setEditTitle(data.title || data.subject || '');
    setEditStatus(data.status || '');
    setEditPriority(data.priority || '');
    setEditSeverity(data.severity || '');
    setEditType(data.type || '');
    setEditAssignee(data.assignee || '');
    setEditDescription(data.description || '');

    if (data.deadline && data.deadline.includes('-')) {
      const parts = data.deadline.split('-');
      if (parts[0].length === 2) {
        setEditDeadline(`${parts[2]}-${parts[1]}-${parts[0]}`);
      } else {
        setEditDeadline(data.deadline);
      }
    } else {
      setEditDeadline('');
    }
  };

  const getMetadata = (fieldValue, metaList) => {
    if (!fieldValue || !metaList || metaList.length === 0) return null;
    const lookFor = (typeof fieldValue === 'object') ? (fieldValue.id ?? fieldValue.key) : fieldValue;
    if (lookFor === undefined || lookFor === null) return null;

    return metaList.find(item => {
      const matchesId = !isNaN(lookFor) && !isNaN(item.id) && Number(item.id) === Number(lookFor);
      const matchesKey = item.key && String(item.key).toLowerCase() === String(lookFor).toLowerCase();
      return matchesId || matchesKey;
    }) || null;
  };

  // --- LÒGICA DE PERMISSOS PER A EDICIÓ ---
  const activeUser = localStorage.getItem('username') || localStorage.getItem('user') || 'Laura';
  const activeUserId = localStorage.getItem('userId');

  let isCreator = false;
  if (issue && issue.created_by) {
    if (typeof issue.created_by === 'string' && issue.created_by.toLowerCase() === activeUser.toLowerCase()) {
      isCreator = true;
    }
    if (activeUserId && String(issue.created_by_id || issue.created_by) === String(activeUserId)) {
      isCreator = true;
    }
    const realCreator = usersList.find(u => Number(u.id) === Number(issue.created_by_id));
    if (realCreator && realCreator.username && realCreator.username.toLowerCase() === activeUser.toLowerCase()) {
      isCreator = true;
    }
  }

  const isAssignee = issue && activeUserId && String(issue.assignee) === String(activeUserId);
  const canEditDeadline = isCreator || isAssignee;

  const handleDeleteIssue = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`/issues/${id}/`);
      setShowDeleteModal(false);
      navigate('/issues');
    } catch (err) {
      console.error("Error al eliminar la issue:", err);
      const backendMessage = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message;
      alert(`Error gestionar permissions/eliminació: ${backendMessage}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveField = async (fieldName) => {
    try {
      if (fieldName === 'deadline') {
        let formattedDate = null;
        if (editDeadline) {
          const parts = editDeadline.split('-');
          if (parts.length === 3 && parts[0].length === 4) {
            formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`;
          } else {
            formattedDate = editDeadline;
          }
        }
        await api.patch(`/issues/${id}/deadline/`, { deadline: formattedDate });
      } else {
        const payload = {
          title: fieldName === 'title' ? editTitle : (issue.title || issue.subject || ''),
          description: fieldName === 'description' ? editDescription : (issue.description || ''),
          status: fieldName === 'status' ? (editStatus ? Number(editStatus) : null) : issue.status,
          priority: fieldName === 'priority' ? (editPriority ? Number(editPriority) : null) : issue.priority,
          severity: fieldName === 'severity' ? (editSeverity ? Number(editSeverity) : null) : issue.severity,
          type: fieldName === 'type' ? (editType ? Number(editType) : null) : issue.type,
          assignee: fieldName === 'assignee' ? (editAssignee ? Number(editAssignee) : null) : issue.assignee,
          tags: issue.tags || [],
          deadline: issue.deadline || null
        };
        await api.put(`/issues/${id}/`, payload);
      }

      const refreshed = await api.get(`/issues/${id}/`);
      setIssue(refreshed.data);
      sincronizarFormulario(refreshed.data);
      setActiveField(null);
    } catch (err) {
      console.error(`Error al guardar el camp ${fieldName}:`, err);
      const backendMessage = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message;
      alert(`Error saving data: ${backendMessage}`);
    }
  };

  const handleCancel = () => {
    if (issue) sincronizarFormulario(issue);
    setActiveField(null);
  };

  // --- GESTIÓ DE COMENTARIS: CREAR, EDITAR I ELIMINAR ---

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      const res = await api.post(`/comments/`, {
        issue: Number(id),
        body: newComment
      });

      setComments([...comments, res.data]);
      setNewComment("");
    } catch (err) {
      console.error("Error when posting comment:", err);
      const backendMessage = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message;
      alert(`The comment could not be posted: ${backendMessage}`);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleStartEditComment = (comment) => {
    setEditingCommentId(comment.id);
    setEditCommentBody(comment.body);
  };

  const handleSaveEditComment = async (commentId) => {
    if (!editCommentBody.trim()) return;
    try {
      // 🟢 Corregit: Canviat PATCH per PUT, enviant també el camp 'issue' obligatori
      const res = await api.put(`/comments/${commentId}/`, {
        issue: Number(id),
        body: editCommentBody
      });

      // Actualització dinàmica de l'estat local (#232)
      setComments(comments.map(c => c.id === commentId ? res.data : c));
      setEditingCommentId(null);
      setEditCommentBody("");
    } catch (err) {
      console.error("Error editing comment:", err);
      const backendMessage = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message;
      alert(`No s'ha pogut desar el comentari editat: ${backendMessage}`);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm("Estàs segur que vols eliminar aquest comentari definitivament?")) return;
    try {
      await api.delete(`/comments/${commentId}/`);
      setComments(comments.filter(c => c.id !== commentId));
    } catch (err) {
      console.error("Error deleting comment:", err);
      const backendMessage = err.response?.data?.message || JSON.stringify(err.response?.data) || err.message;
      alert(`No s'ha pogut eliminar el comentari: ${backendMessage}`);
    }
  };

  if (loading) return <div style={styles.centerText}>Loading issue details #{id}...</div>;

  if (error) return (
    <div style={styles.mainContainer}>
      <div style={styles.errorBanner}>{error}</div>
      <button onClick={() => navigate('/issues')} style={styles.btnCancel}>Go back</button>
    </div>
  );

  if (!issue) return null;

  const realStatus = getMetadata(issue.status, statuses);
  const realPriority = getMetadata(issue.priority, priorities);
  const realSeverity = getMetadata(issue.severity, severities);
  const realType = getMetadata(issue.type, types);

  const realAssignee = usersList.find(u => Number(u.id) === Number(issue.assignee)) || null;
  const assigneeName = realAssignee ? (realAssignee.full_name || realAssignee.username) : 'Unassigned';
  const realCreator = usersList.find(u => Number(u.id) === Number(issue.created_by_id)) || null;
  const creatorName = realCreator ? (realCreator.full_name || realCreator.username) : (issue.created_by || 'Unknown');

  return (
    <div style={styles.mainContainer}>

      {/* MODAL DE CONFIRMACIÓ ELIMINACIÓ ISSUE */}
      {showDeleteModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <h3 style={styles.modalTitle}>Delete Issue</h3>
            <p style={styles.modalText}>Are you sure you want to delete this issue? This action cannot be undone.</p>
            <div style={styles.modalActions}>
              <button onClick={() => setShowDeleteModal(false)} style={styles.btnCancel} disabled={isDeleting}>
                Cancel
              </button>
              <button onClick={handleDeleteIssue} style={styles.btnDeleteConfirm} disabled={isDeleting}>
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAPÇALERA */}
      <div style={styles.headerSection}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <button onClick={() => navigate('/issues')} style={styles.btnBack}>← Back to list</button>
            <span style={styles.idBadge}>#{issue.id}</span>
          </div>
          {isCreator && (
            <button onClick={() => setShowDeleteModal(true)} style={styles.btnDeleteTrigger}>
              Delete Issue
            </button>
          )}
        </div>

        {/* EDITAR TÍTOL */}
        {activeField === 'title' ? (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '12px' }}>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              style={{ ...styles.inputMinimal, maxWidth: '500px', fontSize: '1.5rem', fontWeight: 'bold' }}
              autoFocus
            />
            <button onClick={() => handleSaveField('title')} style={styles.btnSave}>✓</button>
            <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
          </div>
        ) : (
          <h1
            onClick={() => isCreator && setActiveField('title')}
            style={{ ...styles.h1, ...(isCreator ? styles.editableTarget : {}) }}
            title={isCreator ? "Click to edit title" : ""}
          >
            {issue.title || issue.subject || 'No title'} {isCreator && <span style={styles.pencilIcon}>✏️</span>}
          </h1>
        )}

        <div style={styles.metaSubHeader}>
          Created by {issue.created_by_id ? (
            <Link to={`/users/${issue.created_by_id}`} style={styles.userLink}>
              @{creatorName}
            </Link>
          ) : (
            <strong>{creatorName}</strong>
          )} on {new Date(issue.created_at).toLocaleDateString('ca-ES')}
        </div>
      </div>

      <div style={styles.contentWrapper}>

        {/* COLUMNA ESQUERRA */}
        <div style={styles.mainContent}>
          <div style={styles.descriptionBlock}>
            <span style={styles.sectionTitle}>Description</span>

            {/* EDITAR DESCRIPCIÓ */}
            {activeField === 'description' ? (
              <div style={{ marginTop: '10px' }}>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  style={styles.textareaMinimal}
                  autoFocus
                />
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px', justifyContent: 'flex-end' }}>
                  <button onClick={handleCancel} style={styles.btnCancelEdit}>Cancel</button>
                  <button onClick={() => handleSaveField('description')} style={styles.btnSave}>Save Changes</button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => isCreator && setActiveField('description')}
                style={isCreator ? styles.editableTargetBlock : {}}
                title={isCreator ? "Click to edit description" : ""}
              >
                {issue.description ? (
                  <p style={styles.descriptionText}>{issue.description} {isCreator && <span style={styles.pencilIcon}>✏️</span>}</p>
                ) : (
                  <p style={styles.emptyText}>No description provided. {isCreator && <span style={styles.pencilIcon}>✏️</span>}</p>
                )}
              </div>
            )}
          </div>

          {/* SECCIÓ DE COMENTARIS */}
          <div style={styles.commentsSection}>
            <span style={styles.sectionTitle}>Comments ({comments.length})</span>

            <div style={styles.commentsList}>
              {comments.length === 0 ? (
                <p style={styles.emptyText}>There are no comments yet. Be the first to comment!</p>
              ) : (
                comments.map((comment) => {
                  const authorId = comment.author?.id || comment.author;
                  const authorName = comment.author?.username || comment.author;
                  const isCommentOwner =
                    String(authorId) === String(activeUserId) ||
                    String(authorName).toLowerCase() === activeUser.toLowerCase();

                  return (
                    <div key={comment.id} style={styles.commentCard}>
                      <div style={styles.commentHeader}>
                        <div>
                          <span style={styles.commentAuthor}>
                            @{authorName || 'Desconegut'}
                          </span>
                          <span style={styles.commentDate}>
                            {' '} · {new Date(comment.created_at).toLocaleDateString('ca-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            {comment.is_edited && " (edited)"}
                          </span>
                        </div>

                        {isCommentOwner && (
                          <div style={styles.commentActions}>
                            {editingCommentId === comment.id ? (
                              <>
                                <button onClick={() => setEditingCommentId(null)} style={styles.btnCommentCancel}>Cancel·lar</button>
                                <button onClick={() => handleSaveEditComment(comment.id)} style={styles.btnCommentSave}>Desar</button>
                              </>
                            ) : (
                              <>
                                <button onClick={() => handleStartEditComment(comment)} style={styles.btnCommentEdit}>✏️ Editar</button>
                                <button onClick={() => handleDeleteComment(comment.id)} style={styles.btnCommentDelete}>🗑️ Eliminar</button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {editingCommentId === comment.id ? (
                        <textarea
                          value={editCommentBody}
                          onChange={(e) => setEditCommentBody(e.target.value)}
                          style={{ ...styles.commentTextarea, minHeight: '60px', marginTop: '10px' }}
                          autoFocus
                        />
                      ) : (
                        <p style={styles.commentBody}>{comment.body}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddComment} style={styles.commentForm}>
              <textarea
                style={styles.commentTextarea}
                placeholder="Write a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                required
              />
              <button
                type="submit"
                style={{ ...styles.btnSubmitComment, opacity: isSubmittingComment ? 0.7 : 1 }}
                disabled={isSubmittingComment}
              >
                {isSubmittingComment ? 'Sending...' : 'Add Comment'}
              </button>
            </form>
          </div>
        </div>

        {/* COLUMNA DRETA: SIDEBAR */}
        <div style={styles.sidebar}>

          {/* STATUS */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Status</span>
            {activeField === 'status' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} style={styles.selectMinimal} autoFocus>
                  <option value="">--</option>
                  {statuses.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button onClick={() => handleSaveField('status')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(isCreator ? styles.editableTarget : {}) }}
                onClick={() => isCreator && setActiveField('status')}
                title={isCreator ? "Click to edit status" : ""}
              >
                <span style={{...styles.circle, backgroundColor: realStatus?.color || '#94a3b8'}} />
                <span style={{ fontWeight: '600', color: realStatus?.color || '#475569' }}>
                  {realStatus?.name ? realStatus.name.toUpperCase() : 'No status'}
                </span>
                {isCreator && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

          {/* ASSIGNEE */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Assignee</span>
            {activeField === 'assignee' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <select value={editAssignee} onChange={(e) => setEditAssignee(e.target.value)} style={styles.selectMinimal} autoFocus>
                  <option value="">-- Unassigned --</option>
                  {usersList.map(u => <option key={u.id} value={u.id}>{u.full_name || u.username}</option>)}
                </select>
                <button onClick={() => handleSaveField('assignee')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(isCreator ? styles.editableTarget : {}) }}
                onClick={() => isCreator && setActiveField('assignee')}
                title={isCreator ? "Click to edit assignee" : ""}
              >
                {issue.assignee ? (
                  <Link
                    to={`/users/${issue.assignee}`}
                    style={styles.userLink}
                    onClick={(e) => e.stopPropagation()}
                  >
                    @{assigneeName}
                  </Link>
                ) : (
                  <span>{assigneeName}</span>
                )}
                {isCreator && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

          {/* TYPE */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Type</span>
            {activeField === 'type' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <select value={editType} onChange={(e) => setEditType(e.target.value)} style={styles.selectMinimal} autoFocus>
                  <option value="">--</option>
                  {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <button onClick={() => handleSaveField('type')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(isCreator ? styles.editableTarget : {}) }}
                onClick={() => isCreator && setActiveField('type')}
                title={isCreator ? "Click to edit type" : ""}
              >
                <span style={{...styles.circle, backgroundColor: realType?.color || '#cbd5e1'}} />
                <span>{realType?.name || 'No type'}</span>
                {isCreator && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

          {/* SEVERITY */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Severity</span>
            {activeField === 'severity' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <select value={editSeverity} onChange={(e) => setEditSeverity(e.target.value)} style={styles.selectMinimal} autoFocus>
                  <option value="">--</option>
                  {severities.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <button onClick={() => handleSaveField('severity')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(isCreator ? styles.editableTarget : {}) }}
                onClick={() => isCreator && setActiveField('severity')}
                title={isCreator ? "Click to edit severity" : ""}
              >
                <span style={{...styles.circle, backgroundColor: realSeverity?.color || '#cbd5e1'}} />
                <span>{realSeverity?.name || 'Normal'}</span>
                {isCreator && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

          {/* PRIORITY */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Priority</span>
            {activeField === 'priority' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <select value={editPriority} onChange={(e) => setEditPriority(e.target.value)} style={styles.selectMinimal} autoFocus>
                  <option value="">--</option>
                  {priorities.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button onClick={() => handleSaveField('priority')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(isCreator ? styles.editableTarget : {}) }}
                onClick={() => isCreator && setActiveField('priority')}
                title={isCreator ? "Click to edit priority" : ""}
              >
                <span style={{...styles.circle, backgroundColor: realPriority?.color || '#cbd5e1'}} />
                <span>{realPriority?.name || 'Normal'}</span>
                {isCreator && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

          {/* DEADLINE */}
          <div style={styles.attributeBlock}>
            <span style={styles.levelName}>Due Date (Deadline)</span>
            {activeField === 'deadline' ? (
              <div style={{ display: 'flex', gap: '4px' }}>
                <input
                  type="date"
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  style={styles.inputMinimal}
                  autoFocus
                />
                <button onClick={() => handleSaveField('deadline')} style={styles.btnSave}>✓</button>
                <button onClick={handleCancel} style={styles.btnCancelEdit}>✕</button>
              </div>
            ) : (
              <div
                style={{ ...styles.attributeValue, ...(canEditDeadline ? styles.editableTarget : {}) }}
                onClick={() => canEditDeadline && setActiveField('deadline')}
                title={canEditDeadline ? "Click to edit deadline" : "You do not have permission to edit this"}
              >
                <span>{issue.deadline || 'No due date'}</span>
                {canEditDeadline && <span style={styles.pencilIcon}>✏️</span>}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

const styles = {
  mainContainer: { padding: '24px 32px', maxWidth: '1200px', margin: '0 auto', background: '#ffffff', borderRadius: '8px', boxSizing: 'border-box' },
  centerText: { padding: '50px', textAlign: 'center', color: '#2e3440', fontSize: '1.2rem', fontWeight: '500' },
  errorBanner: { background: '#fee2e2', color: '#991b1b', padding: '12px 16px', borderRadius: '4px', marginBottom: '20px', fontSize: '0.9rem', border: '1px solid #fca5a5' },
  headerSection: { marginBottom: '24px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px' },
  btnBack: { background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '14px', fontWeight: '600', padding: 0, textDecoration: 'underline' },
  idBadge: { backgroundColor: '#008aa8', color: '#fff', padding: '4px 8px', borderRadius: '4px', fontWeight: 'bold', fontSize: '14px' },
  h1: { margin: '12px 0 8px 0', fontWeight: '600', color: '#2e3440', fontSize: '2rem' },
  metaSubHeader: { fontSize: '13px', color: '#64748b' },
  contentWrapper: { display: 'flex', gap: '32px', flexWrap: 'wrap' },
  mainContent: { flex: '1 1 60%', minWidth: '300px', display: 'flex', flexDirection: 'column', gap: '24px' },
  descriptionBlock: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '20px', minHeight: '100px' },
  sectionTitle: { fontSize: '16px', fontWeight: 'bold', color: '#1e293b', marginBottom: '12px', display: 'block' },
  descriptionText: { whiteSpace: 'pre-wrap', color: '#334155', margin: 0, fontSize: '15px', lineHeight: '1.6' },
  emptyText: { color: '#94a3b8', fontStyle: 'italic', margin: 0, fontSize: '14px' },
  commentsSection: { borderTop: '2px solid #e2e8f0', paddingTop: '24px' },
  commentsList: { display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' },
  commentCard: { backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '16px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' },
  commentHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' },
  commentAuthor: { fontWeight: '700', color: '#334155', fontSize: '13px' },
  commentDate: { color: '#64748b', fontSize: '12px' },
  commentBody: { margin: 0, color: '#334155', fontSize: '14.5px', whiteSpace: 'pre-wrap', lineHeight: '1.5' },
  commentForm: { display: 'flex', flexDirection: 'column', gap: '10px' },
  commentTextarea: { width: '100%', minHeight: '80px', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', outline: 'none', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' },
  btnSubmitComment: { alignSelf: 'flex-end', backgroundColor: '#008aa8', color: '#ffffff', border: 'none', padding: '10px 20px', borderRadius: '4px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' },
  sidebar: { flex: '1 1 30%', minWidth: '250px', display: 'flex', flexDirection: 'column', gap: '16px', backgroundColor: '#fdfdfd', padding: '20px', borderRadius: '6px', border: '1px solid #e2e8f0', alignSelf: 'flex-start' },
  attributeBlock: { display: 'flex', flexDirection: 'column', gap: '4px' },
  levelName: { fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' },
  attributeValue: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: '#1e293b', fontWeight: '500' },
  circle: { display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', flexShrink: 0 },
  btnCancel: { padding: '10px 24px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', color: '#475569', fontWeight: '600', cursor: 'pointer', fontSize: '14px' },
  editableTarget: { cursor: 'pointer', borderBottom: '1px dashed #008aa8', paddingBottom: '2px', display: 'inline-flex', alignItems: 'center', gap: '4px', transition: '0.2s' },
  editableTargetBlock: { cursor: 'pointer', border: '1px dashed #cbd5e1', padding: '8px', borderRadius: '6px', transition: '0.2s', backgroundColor: '#fff' },
  pencilIcon: { fontSize: '0.85em', marginLeft: '4px', opacity: 0.6, color: '#008aa8' },
  inputMinimal: { padding: '6px 8px', fontSize: '0.95em', border: '1px solid #cbd5e1', borderRadius: '4px', width: '100%', boxSizing: 'border-box', outline: 'none' },
  selectMinimal: { padding: '4px 6px', fontSize: '0.95em', border: '1px solid #cbd5e1', borderRadius: '4px', background: '#fff', outline: 'none', minWidth: '140px' },
  textareaMinimal: { padding: '10px', fontSize: '1em', border: '1px solid #008aa8', borderRadius: '4px', width: '100%', minHeight: '120px', fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none', resize: 'vertical' },
  btnSave: { padding: '6px 12px', backgroundColor: '#008aa8', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' },
  btnCancelEdit: { padding: '6px 12px', backgroundColor: '#94a3b8', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' },
  btnDeleteTrigger: { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px', transition: '0.2s' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalContent: { backgroundColor: '#ffffff', padding: '24px', borderRadius: '8px', maxWidth: '400px', width: '90%', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0' },
  modalTitle: { margin: '0 0 12px 0', color: '#991b1b', fontSize: '1.25rem', fontWeight: '600' },
  modalText: { margin: '0 0 20px 0', color: '#475569', fontSize: '14px', lineHeight: '1.5' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px' },
  btnDeleteConfirm: { padding: '10px 20px', backgroundColor: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '4px', fontWeight: '600', cursor: 'pointer', fontSize: '14px' },
  userLink: { color: '#008aa8', textDecoration: 'none', fontWeight: '600', cursor: 'pointer' },

  commentActions: { display: 'flex', gap: '8px' },
  btnCommentEdit: { background: 'none', border: 'none', color: '#008aa8', cursor: 'pointer', fontSize: '12px', padding: 0 },
  btnCommentDelete: { background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '12px', padding: 0 },
  btnCommentSave: { padding: '4px 8px', backgroundColor: '#008aa8', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' },
  btnCommentCancel: { padding: '4px 8px', backgroundColor: '#e2e8f0', color: '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' },
};

export default IssueDetail;