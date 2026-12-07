import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom'; // 🟢 Afegim useNavigate per a les files d'issues
import api from '../services/api';

const Profile = () => {
  const navigate = useNavigate();

  // Estats del perfil
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [isEditing, setIsEditing] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estats de les pestanyes
  const [activeTab, setActiveTab] = useState('assigned'); // 'assigned' | 'watched' | 'comments'
  const [assignedIssues, setAssignedIssues] = useState([]);
  const [watchedIssues, setWatchedIssues] = useState([]);
  const [myCommentsList, setMyCommentsList] = useState([]);

  // 🟢 Estats per a les metadades de la pàgina principal
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [severities, setSeverities] = useState([]);
  const [types, setTypes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  useEffect(() => {
    const fetchAllProfileData = async () => {
      try {
        setLoading(true);

        // Funció segura per si algun endpoint de metadades respon buit o falla (com a la Main Page)
        const safeGet = async (url) => {
          try {
            const res = await api.get(url);
            return res.data;
          } catch (err) {
            console.error(`Loading error [${url}]:`, err.message);
            return [];
          }
        };

        // Carreguem tot en paral·lel utilitzant els teus endpoints reals i les metadades indispensables
        const [
          resMe,
          resAssigned,
          resWatched,
          resComments,
          statusesData,
          prioritiesData,
          severitiesData,
          typesData,
          usersData
        ] = await Promise.all([
          safeGet('/me/'),
          safeGet('/me/issues/assigned/'),
          safeGet('/me/issues/watched/'),
          safeGet('/me/comments/'),
          safeGet('/issue-statuses/'),
          safeGet('/issue-priorities/'),
          safeGet('/issue-severities/'),
          safeGet('/issue-types/'),
          safeGet('/users/')
        ]);

        setProfileData(resMe);
        setBioInput(resMe.bio || '');

        setAssignedIssues(resAssigned || []);
        setWatchedIssues(resWatched || []);
        setMyCommentsList(resComments || []);

        setStatuses(statusesData);
        setPriorities(prioritiesData);
        setSeverities(severitiesData);
        setTypes(typesData);
        setUsersList(usersData);

      } catch (err) {
        console.error("Error loading profile layout data:", err);
        setError("Your profile and resource synchronization failed.");
      } finally {
        setLoading(false);
      }
    };

    fetchAllProfileData();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const dataToSend = new FormData();
    dataToSend.append('bio', bioInput);

    if (avatarFile) {
      dataToSend.append('avatar', avatarFile);
    }

    try {
      const res = await api.put('/me/', dataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setProfileData({
        ...profileData,
        bio: res.data.bio,
        avatar: res.data.avatar,
      });

      setIsEditing(false);
      setAvatarFile(null);
    } catch (err) {
      console.error("Error updating profile:", err);
      alert("Could not update profile. Check the fields.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div style={styles.centerText}>Generating profile statistics...</div>;
  if (error) return <div style={styles.errorText}>{error}</div>;

  const stats = profileData?.stats || {};

  // 🟢 NOVA FUNCIÓ AUXILIAR: RENDERITZAT D'ISSUES IDÈNTIC A LA PÀGINA PRINCIPAL
  const renderIssuesListTable = (issuesCollection) => {
    if (issuesCollection.length === 0) {
      return <div style={styles.emptyState}>No issue found in this section.</div>;
    }

    return (
      <div style={styles.issuesListSection}>
        <div style={styles.issuesContainer}>

          {/* CAPÇALERA DE COLUMNS */}
          <div style={styles.issueHeader}>
            <div style={{ ...styles.col, width: '110px', fontWeight: 'bold' }}>TYPE</div>
            <div style={{ ...styles.col, width: '110px', fontWeight: 'bold' }}>SEVERITY</div>
            <div style={{ ...styles.col, width: '110px', justifyContent: 'center', fontWeight: 'bold' }}>PRIORITY</div>
            <div style={{ ...styles.col, flexGrow: 1, fontWeight: 'bold', justifyContent: 'left' }}>ISSUE</div>
            <div style={{ ...styles.col, width: '120px', justifyContent: 'center', fontWeight: 'bold' }}>STATUS</div>
            <div style={{ ...styles.col, width: '80px', justifyContent: 'center', fontWeight: 'bold' }}>DATE</div>
            <div style={{ ...styles.col, width: '130px', fontWeight: 'bold', justifyContent: 'center' }}>ASSIGNED TO</div>
          </div>

          {/* RENDERS DE LES ROWS */}
          {issuesCollection.map((issue) => {
            const rawDate = issue.updated_at || issue.created_at;
            const formattedDate = rawDate
              ? new Date(rawDate).toLocaleDateString('ca-ES', { day: '2-digit', month: 'short' })
              : 'n/a';

            const realStatus = statuses.find(s => s.id === Number(issue.status)) || null;
            const statusColor = realStatus?.color || '#94a3b8';
            const statusName = realStatus?.name ? realStatus.name.toUpperCase() : 'No status';

            const realPriority = priorities.find(p => p.id === Number(issue.priority)) || null;
            const priorityColor = realPriority?.color || '#cbd5e1';
            const priorityName = realPriority?.name || 'Normal';

            const realType = types.find(t => t.id === Number(issue.type)) || null;
            const typeColor = realType?.color || '#cbd5e1';
            const typeName = realType?.name || 'No type';

            const realSeverity = severities.find(s => s.id === Number(issue.severity)) || null;
            const severityColor = realSeverity?.color || '#cbd5e1';
            const severityName = realSeverity?.name || 'Normal';

            const realAssignee = usersList.find(u => u.id === Number(issue.assignee)) || null;
            const assigneeName = realAssignee ? (realAssignee.full_name || realAssignee.username) : 'Unassigned';

            return (
              <div
                key={issue.id}
                style={styles.issueRow}
                onClick={() => navigate(`/issues/${issue.id}`)}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#e2e8f0')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#f1f5f9')}
              >
                <div style={{ ...styles.col, width: '110px', gap: '8px' }}>
                  <span style={{ ...styles.circle, backgroundColor: typeColor }} />
                  <span style={styles.enumText}>{typeName}</span>
                </div>

                <div style={{ ...styles.col, width: '110px', gap: '8px' }}>
                  <span style={{ ...styles.circle, backgroundColor: severityColor }} />
                  <span style={styles.enumText}>{severityName}</span>
                </div>

                <div style={{ ...styles.col, width: '110px', justifyContent: 'center', gap: '8px' }}>
                  <span style={{ ...styles.circle, backgroundColor: priorityColor }} />
                  <span style={styles.enumText}>{priorityName}</span>
                </div>

                <div style={{ ...styles.col, flexGrow: 1, minWidth: 0, paddingRight: '15px', justifyContent: 'left' }}>
                  <span style={styles.issueSubject}>#{issue.id} {issue.title || 'No title'}</span>
                </div>

                <div style={{ ...styles.col, width: '120px', justifyContent: 'center' }}>
                  <span style={{ ...styles.badge, color: statusColor }}>{statusName}</span>
                </div>

                <div style={{ ...styles.col, width: '80px', justifyContent: 'center', color: '#70728f', fontSize: '12px' }}>
                  {formattedDate}
                </div>

                <div style={{ ...styles.col, width: '130px', color: '#475569', fontSize: '13px', justifyContent: 'center' }}>
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', justifyContent: 'center' }}>
                    {assigneeName}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>

      {/* TARGETA DE PERFIL */}
      <div style={styles.profileHeaderCard}>
        {!isEditing ? (
          <>
            <div style={styles.avatarContainer}>
              {profileData?.avatar ? (
                <img src={profileData.avatar} alt="Avatar" style={styles.avatarImage} />
              ) : (
                <div style={styles.avatarPlaceholder}>
                  {profileData?.username?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
            </div>

            <div style={styles.userMeta}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <h2 style={styles.username}>@{profileData?.username || 'no_user'}</h2>
                <button onClick={() => setIsEditing(true)} style={styles.btnEdit}>Edit Profile</button>
              </div>
              <p style={styles.bio}>{profileData?.bio || "No bio yet."}</p>

              <div style={styles.tokenContainer}>
                <span style={styles.tokenLabel}>Active API Key:</span>
                <code style={styles.tokenCode}>{localStorage.getItem('api_key') || 'No API Key found'}</code>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveProfile} style={{ width: '100%', display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div style={styles.avatarContainer}>
              <div style={styles.avatarPlaceholder}>-</div>
              <label style={styles.fileLabel}>
                Change Avatar
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files[0])}
                  style={{ display: 'none' }}
                />
              </label>
              {avatarFile && <span style={styles.fileName}>{avatarFile.name.substring(0, 12)}...</span>}
            </div>

            <div style={styles.userMeta}>
              <h2 style={styles.username}>Editing @{profileData?.username}</h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                <label style={styles.inputLabel}>Biography</label>
                <textarea
                  style={styles.textareaBio}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  placeholder="Tell us about yourself..."
                  maxLength={500}
                />
              </div>

              <div style={styles.actionButtonsRow}>
                <button
                  type="button"
                  onClick={() => { setIsEditing(false); setBioInput(profileData.bio || ''); }}
                  style={styles.btnCancel}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={styles.btnSave}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* ESTADÍSTIQUES */}
      <h3 style={styles.sectionTitle}>My work summary</h3>
      <div style={styles.statsGrid}>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #008aa8' }}>
          <span style={styles.statNumber}>{stats.assigned || 0}</span>
          <span style={styles.statLabel}>Assigned issues</span>
        </div>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #f59e0b' }}>
          <span style={styles.statNumber}>{stats.watched || 0}</span>
          <span style={styles.statLabel}>Watched issues</span>
        </div>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #10b981' }}>
          <span style={styles.statNumber}>{stats.created || 0}</span>
          <span style={styles.statLabel}>Created issues</span>
        </div>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #6366f1' }}>
          <span style={styles.statNumber}>{stats.my_comments || 0}</span>
          <span style={styles.statLabel}>Written comments</span>
        </div>
      </div>

      {/* STATUS PLATAFORMA */}
      <h3 style={styles.sectionTitle}>Platform status</h3>
      <div style={styles.systemStatsRow}>
        <div style={styles.systemStat}>
          <span style={styles.systemLabel}>Total project:</span>
          <strong style={styles.systemValue}>{stats.total_issues || 0} issues</strong>
        </div>
        <div style={styles.systemStat}>
          <span style={styles.systemLabel}>Currently open:</span>
          <strong style={{ ...styles.systemValue, color: '#ef4444' }}>{stats.open_issues || 0} active</strong>
        </div>
        <div style={styles.systemStat}>
          <span style={styles.systemLabel}>Closed:</span>
          <strong style={{ ...styles.systemValue, color: '#10b981' }}>{stats.closed_issues || 0} closed</strong>
        </div>
      </div>

      {/* SECCIÓ DE PESTANYES (TABS) */}
      <div style={styles.tabsContainer}>
        <button
          onClick={() => setActiveTab('assigned')}
          style={{ ...styles.tabButton, ...(activeTab === 'assigned' ? styles.activeTabButton : {}) }}
        >
          Assigned Issues ({assignedIssues.length})
        </button>
        <button
          onClick={() => setActiveTab('watched')}
          style={{ ...styles.tabButton, ...(activeTab === 'watched' ? styles.activeTabButton : {}) }}
        >
          Watched Issues ({watchedIssues.length})
        </button>
        <button
          onClick={() => setActiveTab('comments')}
          style={{ ...styles.tabButton, ...(activeTab === 'comments' ? styles.activeTabButton : {}) }}
        >
          My Comments ({myCommentsList.length})
        </button>
      </div>

      {/* CONTINGUT DINÀMIC DE LES PESTANYES */}
      <div style={styles.tabContentPanel}>
        {activeTab === 'assigned' && renderIssuesListTable(assignedIssues)}

        {activeTab === 'watched' && renderIssuesListTable(watchedIssues)}

        {activeTab === 'comments' && (
          <div style={styles.commentsListWrapper}>
            {myCommentsList.length === 0 ? (
              <p style={styles.emptyText}>You haven't written any comments yet.</p>
            ) : (
              myCommentsList.map((comment) => (
                <div key={comment.id} style={styles.commentCard}>
                  <div style={styles.commentHeader}>
                    <span style={styles.commentIssueRef}>
                      On Issue <Link to={`/issues/${comment.issue}`} style={styles.commentLink}>#{comment.issue}</Link>
                    </span>
                    <span style={styles.commentDate}>
                      {new Date(comment.created_at).toLocaleDateString('ca-ES', {
                        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                      {comment.is_edited && " (edited)"}
                    </span>
                  </div>
                  <p style={styles.commentBody}>{comment.body}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

    </div>
  );
};

const styles = {
  container: { maxWidth: '850px', margin: '0 auto', padding: '12px 0' },
  centerText: { padding: '50px', textAlign: 'center', color: '#666', fontSize: '1.2rem', fontWeight: '500' },
  errorText: { padding: '20px', color: '#ef4444', textAlign: 'center', fontWeight: 'bold' },

  profileHeaderCard: { display: 'flex', gap: '24px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '24px', alignItems: 'flex-start', marginBottom: '32px' },
  avatarContainer: { flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' },
  avatarPlaceholder: { width: '90px', height: '90px', borderRadius: '50%', backgroundColor: '#008aa8', color: '#ffffff', fontSize: '36px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '90px', height: '90px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #e2e8f0' },

  userMeta: { display: 'flex', flexDirection: 'column', gap: '8px', flexGrow: 1, minWidth: '280px', textAlign: 'left' },
  username: { margin: 0, color: '#2e3440', fontSize: '1.5rem', fontWeight: '700', textAlign: 'left' },
  bio: { margin: '0', color: '#475569', fontSize: '14px', lineHeight: '1.5', whiteSpace: 'pre-wrap', textAlign: 'left' },

  tokenContainer: { display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', alignItems: 'flex-start' },
  tokenLabel: { fontSize: '12px', color: '#94a3b8', fontWeight: '600' },
  tokenCode: { fontFamily: 'monospace', fontSize: '12px', color: '#008aa8', backgroundColor: '#f1f5f9', padding: '6px 10px', borderRadius: '4px', boxSizing: 'border-box', wordBreak: 'break-all', whiteSpace: 'normal', display: 'block' },

  btnEdit: { backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' },
  textareaBio: { width: '100%', minHeight: '70px', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box' },
  inputLabel: { fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' },
  fileLabel: { fontSize: '12px', color: '#008aa8', cursor: 'pointer', fontWeight: '600', textDecoration: 'underline' },
  fileName: { fontSize: '11px', color: '#64748b', fontStyle: 'italic' },
  actionButtonsRow: { display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '12px' },
  btnCancel: { padding: '6px 16px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', color: '#475569', fontWeight: '600', cursor: 'pointer', fontSize: '13px' },
  btnSave: { padding: '6px 16px', backgroundColor: '#008aa8', border: 'none', borderRadius: '4px', color: '#ffffff', fontWeight: '600', cursor: 'pointer', fontSize: '13px' },

  sectionTitle: { fontSize: '14px', textTransform: 'uppercase', color: '#475569', letterSpacing: '0.5px', marginBottom: '16px', fontWeight: '700' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' },
  statBox: { backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' },
  statNumber: { fontSize: '28px', fontWeight: '700', color: '#1e293b', lineHeight: '1' },
  statLabel: { fontSize: '13px', color: '#64748b', fontWeight: '500' },

  systemStatsRow: { display: 'flex', gap: '20px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '16px 24px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginBottom: '32px' },
  systemStat: { display: 'flex', gap: '6px', fontSize: '14px', alignItems: 'center' },
  systemLabel: { color: '#64748b', fontWeight: '500' },
  systemValue: { color: '#1e293b', fontWeight: '600' },

  // ESTILS DELS TABS GENERALS
  tabsContainer: { display: 'flex', gap: '8px', borderBottom: '2px solid #e2e8f0', marginBottom: '16px' },
  tabButton: { padding: '10px 16px', background: 'none', border: 'none', borderBottom: '3px solid transparent', color: '#64748b', fontSize: '14px', fontWeight: '600', cursor: 'pointer', transition: '0.2s', paddingBottom: '12px' },
  activeTabButton: { color: '#008aa8', borderBottomColor: '#008aa8' },
  tabContentPanel: { padding: '8px 0' },
  emptyText: { color: '#94a3b8', fontStyle: 'italic', margin: '10px 0', fontSize: '14px' },

  // 🟢 IMPORTATS DE LA MAIN PAGE: ESTILS EXACTES DE LA LLISTA D'ISSUES
  issuesListSection: { width: '100%', overflowX: 'auto' },
  issuesContainer: { display: 'flex', flexDirection: 'column', width: '100%', minWidth: '1050px', gap: '10px' },
  issueHeader: { display: 'flex', color: '#70728f', fontSize: '.7rem', padding: '0.5rem 0.6rem', textTransform: 'uppercase', gap: '10px', marginBottom: '5px', borderBottom: '1px solid #e2e8f0' },
  issueRow: { display: 'flex', alignItems: 'center', background: '#f1f5f9', borderRadius: '8px', padding: '.6rem', cursor: 'pointer', gap: '10px', transition: 'background 0.2s' },
  col: { display: 'flex', alignItems: 'center' },
  issueSubject: { color: '#008aa8', fontWeight: '500', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  enumText: { fontSize: '13px', color: '#475569', fontWeight: '500' },
  badge: { padding: '4px 10px', borderRadius: '4px', fontSize: '12px', fontWeight: '700' },
  circle: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0 },
  emptyState: { textAlign: 'center', color: '#6b7280', padding: '40px' },

  // ESTILS DELS COMENTARIS
  commentsListWrapper: { display: 'flex', flexDirection: 'column', gap: '12px' },
  commentCard: { backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '16px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' },
  commentHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' },
  commentIssueRef: { fontWeight: '700', color: '#475569', fontSize: '13px' },
  commentLink: { color: '#008aa8', textDecoration: 'none' },
  commentDate: { color: '#64748b', fontSize: '12px' },
  commentBody: { margin: 0, color: '#334155', fontSize: '14.5px', whiteSpace: 'pre-wrap', lineHeight: '1.5', textAlign: 'left' }
};

export default Profile;