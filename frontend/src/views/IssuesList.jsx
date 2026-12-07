import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';

function IssuesList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Estats de dades des de l'API
  const [issues, setIssues] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [severities, setSeverities] = useState([]);
  const [types, setTypes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  // Estats de càrrega i control d'interfície
  const [loadingMetadata, setLoadingMetadata] = useState(true);
  const [loadingIssues, setLoadingIssues] = useState(true);
  const [error, setError] = useState(null);

  const [searchInput, setSearchInput] = useState(searchParams.get('titol') || '');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // 1️⃣ Carrega de totes les estructures de dades inicials
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        setLoadingMetadata(true);

        const safeGet = async (url) => {
          try {
            const cleanUrl = url.endsWith('/') ? url : `${url}/`;
            const res = await api.get(cleanUrl);

            return Array.isArray(res.data)
              ? res.data
              : res.data.results || [];
          } catch (err) {
            console.error(`Error carregant ${url}:`, err);
            return [];
          }
        };

        const [s, p, v, t, u] = await Promise.all([
          safeGet('issue-statuses'),
          safeGet('issue-priorities'),
          safeGet('issue-severities'),
          safeGet('issue-types'),
          safeGet('users'),
        ]);

        setStatuses(s);
        setPriorities(p);
        setSeverities(v);
        setTypes(t);
        setUsersList(u);

      } catch (globalErr) {
        console.error("Critic Error:", globalErr);
        setError("Error loading system metadata.");
      } finally {
        setLoadingMetadata(false);
      }
    };

    fetchMetadata();
  }, []);

  // 2️⃣ Escolta els canvis de la URL per demanar dades filtrades
    useEffect(() => {
      const fetchFilteredIssues = async () => {
        try {
          setLoadingIssues(true);
          const res = await api.get(`issues/?${searchParams.toString()}`);

          const dataToSet = res.data.results || res.data;

          if (Array.isArray(dataToSet)) {
            setIssues(dataToSet);
            setError(null);
          } else {
            console.error("Dades rebudes no són un array:", res.data);
            setIssues([]);
            setError("Format de dades del servidor incorrecte.");
          }
        } catch (err) {
          console.error("Error carregant issues:", err.response?.data || err.message);
          setIssues([]);
          setError("Error en la sincronització de dades filtrades.");
        } finally {
          setLoadingIssues(false);
        }
      };

      fetchFilteredIssues();
      setSearchInput(searchParams.get('titol') || '');
    }, [searchParams]);

  // 3️⃣ Gestor genèric de Checkboxes
  const handleFilterChange = (paramKey, value, isChecked) => {
    const newParams = new URLSearchParams(searchParams);

    if (isChecked) {
      newParams.append(paramKey, value);
    } else {
      const updatedValues = newParams.getAll(paramKey).filter(v => v !== String(value));
      newParams.delete(paramKey);
      updatedValues.forEach(v => newParams.append(paramKey, v));
    }
    setSearchParams(newParams);
  };

  // 4️⃣ Gestió d'ordenació dinàmica (Ascendent / Descendent)
  const handleSortChange = (field) => {
    const newParams = new URLSearchParams(searchParams);
    const currentOrder = newParams.get('order') || '-id';

    if (currentOrder === field) {
      // Si ja està ordenat en ascendent, canvia a descendent (-nom_camp)
      newParams.set('order', `-${field}`);
    } else {
      // Si és un camp nou o estava descendent, passa a ascendent
      newParams.set('order', field);
    }
    setSearchParams(newParams);
  };

  // Helper visual per mostrar l'estat de l'ordenació a la capçalera
  const renderSortIcon = (field) => {
    const currentOrder = searchParams.get('order') || '-id';
    if (currentOrder === field) return ' ▴';
    if (currentOrder === `-${field}`) return ' ▾';
    return ' ⇅';
  };

  // 5️⃣ Barra de cerca
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const newParams = new URLSearchParams(searchParams);
    if (searchInput.trim()) {
      newParams.set('titol', searchInput.trim());
    } else {
      newParams.delete('titol');
    }
    setSearchParams(newParams);
  };

  const handleClearFilters = () => {
    setSearchParams(new URLSearchParams());
    setSearchInput('');
  };

  if (loadingMetadata) return <div style={styles.centerText}>Synchronizing data with Django...</div>;
  if (error) return <div style={styles.errorText}>{error}</div>;

  // Extreure llistats de la URL per als Checkboxes
  const activeTypes = searchParams.getAll('inc_type');
  const activeSeverities = searchParams.getAll('inc_severity');
  const activePriorities = searchParams.getAll('inc_priority');
  const activeStatuses = searchParams.getAll('inc_status');
  const activeAssignees = searchParams.getAll('inc_assignee');
  const activeCreators = searchParams.getAll('inc_created_by');

  const totalActiveFilters = activeTypes.length + activeSeverities.length + activePriorities.length + activeStatuses.length + activeAssignees.length + activeCreators.length;

  return (
    <div style={styles.mainContent}>

      {/* CONTROLS SUPERIORS */}
      <div style={styles.headerControls}>
        <div style={styles.tableControls}>
          <button
            style={mobileFiltersOpen ? styles.btnFilterActive : styles.btnFilterToggle}
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
          >
            {mobileFiltersOpen ? 'Hide Filters' : 'Filters'} {totalActiveFilters > 0 && ` (${totalActiveFilters})`}
          </button>

          <div style={styles.tgInputSearch}>
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
              <input
                type="text"
                style={styles.searchInput}
                placeholder="subject or reference"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchParams.get('titol') && (
                <button
                  type="button"
                  onClick={() => { setSearchInput(''); const p = new URLSearchParams(searchParams); p.delete('titol'); setSearchParams(p); }}
                  style={styles.btnClearMini}
                >
                  ✕
                </button>
              )}
            </form>
          </div>
        </div>

        <div style={styles.newIssueContainer}>
          <button style={styles.btnBulk} onClick={() => navigate('/issues/bulk')}>
            <span>BULK INSERT</span>
          </button>
          <button style={styles.btnSmall} onClick={() => navigate('/issues/new')}>
            <span>+ NEW ISSUE</span>
          </button>
        </div>
      </div>

      {/* PANELL DE FILTRES AMB COLORS DINÀMICS */}
      <div style={{ ...styles.filterPanel, display: mobileFiltersOpen ? 'flex' : 'none' }}>

        {/* FILTRE 1: TYPE (AMB COLOR) */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Type</span>
          <div style={styles.checkboxList}>
            {types.map(t => (
              <label key={t.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activeTypes.includes(t.key)}
                  onChange={(e) => handleFilterChange('inc_type', t.key, e.target.checked)}
                />
                <span style={{ color: t.color || '#475569', fontWeight: '600', fontSize: '13px' }}>{t.name}</span>
              </label>
            ))}
          </div>
        </div>

        {/* FILTRE 2: SEVERITY (AMB COLOR) */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Severity</span>
          <div style={styles.checkboxList}>
            {severities.map(s => (
              <label key={s.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activeSeverities.includes(s.key)}
                  onChange={(e) => handleFilterChange('inc_severity', s.key, e.target.checked)}
                />
                <span style={{ color: s.color || '#475569', fontWeight: '600', fontSize: '13px' }}>{s.name}</span>
              </label>
            ))}
          </div>
        </div>

        {/* FILTRE 3: PRIORITIES (AMB COLOR) */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Priority</span>
          <div style={styles.checkboxList}>
            {priorities.map(p => (
              <label key={p.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activePriorities.includes(p.key)}
                  onChange={(e) => handleFilterChange('inc_priority', p.key, e.target.checked)}
                />
                <span style={{ color: p.color || '#475569', fontWeight: '600', fontSize: '13px' }}>{p.name}</span>
              </label>
            ))}
          </div>
        </div>

        {/* FILTRE 4: STATUS (AMB COLOR) */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Status</span>
          <div style={styles.checkboxList}>
            {statuses.map(s => (
              <label key={s.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activeStatuses.includes(s.key)}
                  onChange={(e) => handleFilterChange('inc_status', s.key, e.target.checked)}
                />
                <span style={{ color: s.color, fontWeight: '700', fontSize: '12px' }}>{s.name.toUpperCase()}</span>
              </label>
            ))}
          </div>
        </div>

        {/* FILTRE 5: ASSIGNED TO */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Assigned to</span>
          <div style={styles.checkboxList}>
            {usersList.map(u => (
              <label key={u.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activeAssignees.includes(String(u.id))}
                  onChange={(e) => handleFilterChange('inc_assignee', u.id, e.target.checked)}
                />
                <span>{u.full_name || u.username}</span>
              </label>
            ))}
          </div>
        </div>

        {/* FILTRE 6: CREATED BY */}
        <div style={styles.filterGroup}>
          <span style={styles.filterGroupTitle}>Created by</span>
          <div style={styles.checkboxList}>
            {usersList.map(u => (
              <label key={u.id} style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={activeCreators.includes(String(u.id))}
                  onChange={(e) => handleFilterChange('inc_created_by', u.id, e.target.checked)}
                />
                <span>{u.full_name || u.username}</span>
              </label>
            ))}
          </div>
        </div>

        <button onClick={handleClearFilters} style={styles.btnClearAll}>Clear Filters</button>
      </div>

      {/* SECCIÓ DE LA TAULA */}
      <div style={styles.issuesListSection}>
        {loadingIssues ? (
          <div style={styles.centerText}>Updating results...</div>
        ) : (
          <div style={styles.issuesContainer}>

            {/* CAPÇALERA DE COLUMNS INTERACTIVA AMB ACCIÓ D'ORDENACIÓ */}
            <div style={styles.issueHeader}>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '110px' }} onClick={() => handleSortChange('type')}>
                TYPE{renderSortIcon('type')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '110px' }} onClick={() => handleSortChange('severity')}>
                SEVERITY{renderSortIcon('severity')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '110px', justifyContent: 'center' }} onClick={() => handleSortChange('priority')}>
                PRIORITY{renderSortIcon('priority')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, flexGrow: 1, justifyContent: 'left' }} onClick={() => handleSortChange('id')}>
                ISSUE{renderSortIcon('id')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '120px', justifyContent: 'center' }} onClick={() => handleSortChange('status')}>
                STATUS{renderSortIcon('status')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '80px', justifyContent: 'center' }} onClick={() => handleSortChange('updated_at')}>
                MODIFIED{renderSortIcon('updated_at')}
              </div>
              <div style={{ ...styles.col, ...styles.sortableHeader, width: '130px', justifyContent: 'left' }} onClick={() => handleSortChange('assignee')}>
                ASSIGN TO{renderSortIcon('assignee')}
              </div>
            </div>

            {issues.length === 0 ? (
              <div style={styles.emptyState}>No issue found with the active filters.</div>
            ) : (
              issues.map(issue => {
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
                    onMouseEnter={(e) => e.currentTarget.style.background = '#e2e8f0'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#f1f5f9'}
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
                      <span style={{ ...styles.badge, color: statusColor }}>
                        {statusName}
                      </span>
                    </div>

                    <div style={{ ...styles.col, width: '80px', justifyContent: 'center', color: '#70728f', fontSize: '12px' }}>
                      {formattedDate}
                    </div>

                    <div style={{ ...styles.col, width: '130px', color: '#475569', fontSize: '13px', justifyContent: 'left' }}>
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {assigneeName}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  mainContent: { padding: '16px 32px' },
  centerText: { padding: '40px', textAlign: 'center', color: '#666', fontSize: '1.2em' },
  errorText: { padding: '20px', color: '#e44057', textAlign: 'center', fontWeight: 'bold' },
  headerControls: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' },
  tableControls: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },

  btnFilterToggle: { background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '8px 12px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: '600', color: '#475569', cursor: 'pointer' },
  btnFilterActive: { background: '#008aa8', border: '1px solid #008aa8', padding: '8px 12px', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: '600', color: '#ffffff', cursor: 'pointer' },

  tgInputSearch: { display: 'block' },
  searchInput: { padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', width: '250px', fontSize: '13px', outline: 'none' },
  btnClearMini: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', marginLeft: '-25px', fontSize: '12px' },

  filterPanel: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', marginBottom: '20px', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' },
  filterGroup: { display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '150px', flex: '1 1 0px' },
  filterGroupTitle: { fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.5px' },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '8px',
    fontSize: '13px',
    color: '#334155',
    cursor: 'pointer',
    width: '100%',
    textAlign: 'left'
  },

  checkboxList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    maxHeight: '130px',
    overflowY: 'auto',
    background: '#ffffff',
    padding: '8px',
    borderRadius: '4px',
    border: '1px solid #e2e8f0',
    alignItems: 'flex-start'
  },
  btnClearAll: { alignSelf: 'flex-end', backgroundColor: '#fee2e2', color: '#ef4444', border: 'none', padding: '8px 14px', borderRadius: '4px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', marginTop: '10px' },

  newIssueContainer: { display: 'flex', gap: '12px', alignItems: 'center' },
  btnBulk: { border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#475569', padding: '8px 14px', borderRadius: '4px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },
  btnSmall: { border: 'none', backgroundColor: '#83EEDE', color: '#000', padding: '8px 14px', borderRadius: '4px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' },

  issuesListSection: { width: '100%', overflowX: 'auto' },
  issuesContainer: { display: 'flex', flexDirection: 'column', width: '100%', minWidth: '1050px', gap: '10px' },
  issueHeader: { display: 'flex', color: '#70728f', fontSize: '.7rem', padding: '0.5rem 0.6rem', textTransform: 'uppercase', gap: '10px', marginBottom: '5px', borderBottom: '1px solid #e2e8f0' },

  // Estils per a la capçalera ordenable
  sortableHeader: { fontWeight: 'bold', cursor: 'pointer', userSelect: 'none', gap: '4px' },

  issueRow: { display: 'flex', alignItems: 'center', background: '#f1f5f9', borderRadius: '8px', padding: '.6rem', cursor: 'pointer', gap: '10px', transition: 'background 0.2s' },
  col: { display: 'flex', alignItems: 'center' },
  issueSubject: { color: '#008aa8', fontWeight: '500', fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  enumText: { fontSize: '13px', color: '#475569', fontWeight: '500' },
  badge: { padding: '4px 10px', borderRadius: '4px', fontSize: '12px', fontWeight: '700' },
  circle: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', flexShrink: 0 },
  emptyState: { textAlign: 'center', color: '#6b7280', padding: '40px' }
};

export default IssuesList;