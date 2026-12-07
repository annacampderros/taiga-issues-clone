import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const UserProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  // Estats de l'usuari
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 🟢 Estats per a les dues pestanyes
  const [activeTab, setActiveTab] = useState('assigned'); // 'assigned' | 'comments'
  const [assignedIssues, setAssignedIssues] = useState([]);
  const [userCommentsList, setUserCommentsList] = useState([]);

  // 🟢 Estats per a les metadades de l'estil Main Page
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [severities, setSeverities] = useState([]);
  const [types, setTypes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  useEffect(() => {
    const fetchAllUserData = async () => {
      try {
        setLoading(true);

        const safeGet = async (url) => {
          try {
            const res = await api.get(url);
            return res.data;
          } catch (err) {
            console.error(`Loading error [${url}]:`, err.message);
            return [];
          }
        };

        // 🟢 Carreguem les dades d'aquest usuari concret i les metadades estructurals
        const [
          resUser,
          resAssigned,
          resComments,
          statusesData,
          prioritiesData,
          severitiesData,
          typesData,
          usersData
        ] = await Promise.all([
          safeGet(`/users/${id}/`),
          safeGet(`/users/${id}/issues/assigned/`),
          safeGet(`/users/${id}/comments/`),
          safeGet('/issue-statuses/'),
          safeGet('/issue-priorities/'),
          safeGet('/issue-severities/'),
          safeGet('/issue-types/'),
          safeGet('/users/')
        ]);

        setUserData(resUser);
        setAssignedIssues(resAssigned || []);
        setUserCommentsList(resComments || []);

        setStatuses(statusesData);
        setPriorities(prioritiesData);
        setSeverities(severitiesData);
        setTypes(typesData);
        setUsersList(usersData);

      } catch (err) {
        console.error("Error loading user profile layout data:", err);
        setError("Could not fully synchronized this user's workspace data.");
      } finally {
        setLoading(false);
      }
    };

    fetchAllUserData();
  }, [id]);

  if (loading) return <div style={styles.centerText}>Loading user profile layout...</div>;
  if (error) return <div style={styles.errorText}>{error}</div>;

  // 🟢 FUNCIÓ AUXILIAR: RE-UTILITZA L'ESTIL DE TAULA DE LA PÀGINA PRINCIPAL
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

      {/* Botó per tornar enrere */}
      <button onClick={() => navigate(-1)} style={styles.btnBack}>← Go back</button>

      {/* CARD DE PERFIL */}
      <div style={styles.profileHeaderCard}>
        <div style={styles.avatarContainer}>
          {userData?.avatar ? (
            <img src={userData.avatar} alt="Avatar" style={styles.avatarImage} />
          ) : (
            <div style={styles.avatarPlaceholder}>
              {userData?.username?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
        </div>

        <div style={styles.userMeta}>
          <h2 style={styles.username}>@{userData?.username || 'unknown_user'}</h2>
          <p style={styles.bio}>{userData?.bio || "This user hasn't written a biography yet."}</p>
        </div>
      </div>

      {/* RESUM D'ACTIVITAT */}
      <h3 style={styles.sectionTitle}>User activity summary</h3>
      <div style={styles.statsGrid}>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #008aa8' }}>
          <span style={styles.statNumber}>{assignedIssues.length}</span>
          <span style={styles.statLabel}>Assigned issues</span>
        </div>
        <div style={{ ...styles.statBox, borderLeft: '4px solid #6366f1' }}>
          <span style={styles.statNumber}>{userCommentsList.length}</span>
          <span style={styles.statLabel}>Written comments</span>
        </div>
      </div>

      <div style={styles.tabsContainer}>
        <button
          onClick={() => setActiveTab('assigned')}
          style={{ ...styles.tabButton, ...(activeTab === 'assigned' ? styles.activeTabButton : {}) }}
        >
          Assigned Issues ({assignedIssues.length})
        </button>
        <button
          onClick={() => setActiveTab('comments')}
          style={{ ...styles.tabButton, ...(activeTab === 'comments' ? styles.activeTabButton : {}) }}
        >
          Comments ({userCommentsList.length})
        </button>
      </div>

      <div style={styles.tabContentPanel}>
        {activeTab === 'assigned' && renderIssuesListTable(assignedIssues)}

        {activeTab === 'comments' && (
          <div style={styles.commentsListWrapper}>
            {userCommentsList.length === 0 ? (
              <p style={styles.emptyText}>This user hasn't written any comments yet.</p>
            ) : (
              userCommentsList.map((comment) => (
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
  btnBack: { background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '14px', fontWeight: '600', padding: 0, textDecoration: 'underline', marginBottom: '16px', display: 'block' },

  profileHeaderCard: { display: 'flex', gap: '24px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '24px', alignItems: 'flex-start', marginBottom: '32px' },
  avatarContainer: { flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' },
  avatarPlaceholder: { width: '90px', height: '90px', borderRadius: '50%', backgroundColor: '#64748b', color: '#ffffff', fontSize: '36px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '90px', height: '90px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #e2e8f0' },

  userMeta: { display: 'flex', flexDirection: 'column', gap: '8px', flexGrow: 1, minWidth: '280px', textAlign: 'left' },
  username: { margin: 0, color: '#2e3440', fontSize: '1.5rem', fontWeight: '700', textAlign: 'left' },
  bio: { margin: '0', color: '#475569', fontSize: '14px', lineHeight: '1.5', whiteSpace: 'pre-wrap', textAlign: 'left' },

  sectionTitle: { fontSize: '14px', textTransform: 'uppercase', color: '#475569', letterSpacing: '0.5px', marginBottom: '16px', fontWeight: '700' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' },
  statBox: { backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' },
  statNumber: { fontSize: '28px', fontWeight: '700', color: '#1e293b', lineHeight: '1' },
  statLabel: { fontSize: '13px', color: '#64748b', fontWeight: '500' },

  // ESTILS DELS TABS
  tabsContainer: { display: 'flex', gap: '8px', borderBottom: '2px solid #e2e8f0', marginBottom: '16px' },
  tabButton: { padding: '10px 16px', background: 'none', border: 'none', borderBottom: '3px solid transparent', color: '#64748b', fontSize: '14px', fontWeight: '600', cursor: 'pointer', transition: '0.2s', paddingBottom: '12px' },
  activeTabButton: { color: '#008aa8', borderBottomColor: '#008aa8' },
  tabContentPanel: { padding: '8px 0' },
  emptyText: { color: '#94a3b8', fontStyle: 'italic', margin: '10px 0', fontSize: '14px' },

  // ESTILS EXACTES DE LA MAIN PAGE (ISSUES)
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

export default UserProfile;