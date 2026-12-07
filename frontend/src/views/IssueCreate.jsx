import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const IssueCreate = () => {
  const navigate = useNavigate();

  // --- ESTATS DEL FORMULARI ---
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [statusVal, setStatusVal] = useState('');
  const [priorityVal, setPriorityVal] = useState('');
  const [severityVal, setSeverityVal] = useState('');
  const [typeVal, setTypeVal] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [tags, setTags] = useState([]);

  // --- METADADES DE L'API (SELECTORS) ---
  const [statuses, setStatuses] = useState([]);
  const [priorities, setPriorities] = useState([]);
  const [severities, setSeverities] = useState([]);
  const [types, setTypes] = useState([]);
  const [usersList, setUsersList] = useState([]);

  // --- COPIES INTERNES DELS VALORS PER DEFECTE ---
  const [fallbackStatus, setFallbackStatus] = useState(null);
  const [fallbackPriority, setFallbackPriority] = useState(null);
  const [fallbackSeverity, setFallbackSeverity] = useState(null);
  const [fallbackType, setFallbackType] = useState(null);

  // --- UI CONTROLS ---
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const loadApiData = async () => {
      try {
        setLoading(true);

        const safeFetch = async (url) => {
          try {
            const res = await api.get(url);
            return res.data;
          } catch (err) {
            console.warn(`Endpoint could not be loaded: ${url}`, err);
            return [];
          }
        };

        const [dStatuses, dPriorities, dSeverities, dTypes, dUsers] = await Promise.all([
          safeFetch('/issue-statuses/'),
          safeFetch('/issue-priorities/'),
          safeFetch('/issue-severities/'),
          safeFetch('/issue-types/'),
          safeFetch('/users/')
        ]);

        setStatuses(dStatuses);
        setPriorities(dPriorities);
        setSeverities(dSeverities);
        setTypes(dTypes);
        setUsersList(dUsers);

        const defStatus = dStatuses.find(s => s.is_default)?.id || dStatuses[0]?.id || '';
        const defPriority = dPriorities.find(p => p.is_default)?.id || dPriorities[0]?.id || '';
        const defSeverity = dSeverities.find(s => s.is_default)?.id || dSeverities[0]?.id || '';
        const defType = dTypes.find(t => t.is_default)?.id || dTypes[0]?.id || '';

        setFallbackStatus(defStatus);
        setFallbackPriority(defPriority);
        setFallbackSeverity(defSeverity);
        setFallbackType(defType);

        setStatusVal(defStatus);
        setPriorityVal(defPriority);
        setSeverityVal(defSeverity);
        setTypeVal(defType);

      } catch (error) {
        console.error("Error loading API selectors", error);
      } finally {
        setLoading(false);
      }
    };

    loadApiData();
  }, []);

  // --- GESTIÓ DINÀMICA DE TAGS ---
  const handleAddTagSlot = () => setTags([...tags, '']);
  const handleTagChange = (index, value) => {
    const updated = [...tags];
    updated[index] = value;
    setTags(updated);
  };
  const handleRemoveTag = (index) => setTags(tags.filter((_, i) => i !== index));

  // --- ENVIAMENT CAP A DJANGO ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    const finalStatus = statusVal || fallbackStatus;
    const finalPriority = priorityVal || fallbackPriority;
    const finalSeverity = severityVal || fallbackSeverity;
    const finalType = typeVal || fallbackType;

    const payload = {
      title: title,
      description: description || "",
      status: finalStatus ? Number(finalStatus) : null,
      priority: finalPriority ? Number(finalPriority) : null,
      severity: finalSeverity ? Number(finalSeverity) : null,
      type: finalType ? Number(finalType) : null,
      assignee: assigneeId ? Number(assigneeId) : null,
      deadline: deadline || null,
      tags: tags.map(t => Number(t)).filter(t => !isNaN(t) && t > 0)
    };

    try {
      const response = await api.post('/issues/', payload);
      navigate(`/issues/${response.data.id}`);
    } catch (err) {
      console.error("Error returned by Django:", err);
      if (err.response && err.response.data) {
        setErrors(err.response.data);
      } else {
        setErrors({ non_field_errors: 'Server connection error.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <div style={styles.centerText}>Loading API configuration...</div>;

  return (
    <div style={styles.mainContainer}>
      <div style={styles.headerSection}>
        <h1 style={styles.h1}>New Issue</h1>
      </div>

      {errors.non_field_errors && (
        <div style={styles.errorBanner}>{errors.non_field_errors}</div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={styles.formWrapper}>

          {/* COLUMNA ESQUERRA */}
          <div style={styles.mainContent}>
            <div style={styles.formGroup}>
              <input
                type="text"
                style={{ ...styles.subjectInput, ...(errors.title ? styles.inputError : {}) }}
                placeholder="Subject *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              {errors.title && <span style={styles.errorText}>{errors.title}</span>}
            </div>

            {/* SECCIÓ DINÀMICA DE TAGS */}
            <div style={styles.sectionContainer}>
              <span style={styles.levelName}>Tags (Number ID)</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                {tags.map((tagId, index) => (
                  <div key={index} style={styles.tagRow}>
                    <input
                      type="number"
                      min="1"
                      placeholder="Tag ID"
                      style={styles.numericInput}
                      value={tagId}
                      onChange={(e) => handleTagChange(index, e.target.value)}
                    />
                    <button type="button" style={styles.btnRemoveTag} onClick={() => handleRemoveTag(index)}>✕</button>
                  </div>
                ))}
              </div>
              <button type="button" style={styles.btnTagAdd} onClick={handleAddTagSlot}>
                + Add Tag
              </button>
              {errors.tags && <span style={styles.errorText}>{errors.tags}</span>}
            </div>

            <div style={styles.formGroup}>
              <textarea
                style={{ ...styles.descriptionTextarea, ...(errors.description ? styles.inputError : {}) }}
                placeholder="Please add descriptive text to help others better understand this issue..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {errors.description && <span style={styles.errorText}>{errors.description}</span>}
            </div>
          </div>

          {/* SIDEBAR DRETA */}
          <div style={styles.sidebar}>
            <div>
              <div style={styles.levelName}>Status</div>
              <select style={styles.taigaSelect} value={statusVal} onChange={(e) => setStatusVal(e.target.value)}>
                <option value="">-- Use default --</option>
                {statuses.map(s => <option key={s.id} value={s.id}>{s.name.toUpperCase()} {s.is_default && '(Default)'}</option>)}
              </select>
              {errors.status && <span style={styles.errorText}>{errors.status}</span>}
            </div>

            <div>
              <div style={styles.levelName}>Assignee</div>
              <select style={styles.taigaSelect} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Unassigned</option>
                {usersList.map(u => <option key={u.id} value={u.id}>{u.full_name || u.username}</option>)}
              </select>
              {errors.assignee && <span style={styles.errorText}>{errors.assignee}</span>}
            </div>

            <div>
              <div style={styles.levelName}>Type</div>
              <select style={styles.taigaSelect} value={typeVal} onChange={(e) => setTypeVal(e.target.value)}>
                <option value="">-- Use default --</option>
                {types.map(t => <option key={t.id} value={t.id}>{t.name} {t.is_default && '(Default)'}</option>)}
              </select>
              {errors.type && <span style={styles.errorText}>{errors.type}</span>}
            </div>

            <div>
              <div style={styles.levelName}>Severity</div>
              <select style={styles.taigaSelect} value={severityVal} onChange={(e) => setSeverityVal(e.target.value)}>
                <option value="">-- Use default --</option>
                {severities.map(s => <option key={s.id} value={s.id}>{s.name} {s.is_default && '(Default)'}</option>)}
              </select>
              {errors.severity && <span style={styles.errorText}>{errors.severity}</span>}
            </div>

            <div>
              <div style={styles.levelName}>Priority</div>
              <select style={styles.taigaSelect} value={priorityVal} onChange={(e) => setPriorityVal(e.target.value)}>
                <option value="">-- Use default --</option>
                {priorities.map(p => <option key={p.id} value={p.id}>{p.name} {p.is_default && '(Default)'}</option>)}
              </select>
              {errors.priority && <span style={styles.errorText}>{errors.priority}</span>}
            </div>

            <div>
              <div style={styles.levelName}>Due Date (Deadline)</div>
              <input
                type="date"
                style={styles.numericInput}
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
              {errors.deadline && <span style={styles.errorText}>{errors.deadline}</span>}
            </div>
          </div>

        </div>

        {/* BOTONS ACCIÓ */}
        <div style={styles.btnContainer}>
          <button type="button" style={styles.btnCancel} onClick={() => navigate('/issues')} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" style={styles.btnBig} disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create'}
          </button>
        </div>
      </form>
    </div>
  );
};

const styles = {
  mainContainer: { padding: '24px 32px', maxWidth: '1200px', margin: '0 auto', background: '#ffffff', borderRadius: '8px', boxSizing: 'border-box' },
  centerText: { padding: '50px', textAlign: 'center', color: '#2e3440', fontSize: '1.2rem', fontWeight: '500' },
  headerSection: { marginBottom: '24px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' },
  h1: { margin: 0, fontWeight: '500', color: '#2e3440', fontSize: '1.8rem' },
  formWrapper: { display: 'flex', gap: '32px' },
  mainContent: { flex: 1, display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  sidebar: { width: '280px', display: 'flex', flexDirection: 'column', gap: '20px', backgroundColor: '#f8fafc', padding: '20px', borderRadius: '6px', border: '1px solid #e2e8f0' },

  subjectInput: { width: '100%', padding: '12px 16px', border: '2px solid #cbd5e1', borderRadius: '4px', fontSize: '16px', outline: 'none', boxSizing: 'border-box', color: '#2e3440', backgroundColor: '#ffffff' },
  descriptionTextarea: { width: '100%', minHeight: '200px', padding: '14px', border: '2px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', outline: 'none', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit', color: '#2e3440', backgroundColor: '#ffffff' },
  taigaSelect: { width: '100%', padding: '10px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', outline: 'none', boxSizing: 'border-box', color: '#2e3440', backgroundColor: '#ffffff', fontWeight: '500' },
  numericInput: { width: '100%', padding: '10px 12px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '14px', outline: 'none', boxSizing: 'border-box', color: '#2e3440', backgroundColor: '#ffffff' },

  levelName: { fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px', display: 'block' },
  sectionContainer: { border: '1px solid #e2e8f0', padding: '16px', borderRadius: '4px', backgroundColor: '#fdfdfd' },
  tagRow: { display: 'flex', gap: '8px', alignItems: 'center' },
  btnRemoveTag: { background: 'none', border: 'none', color: '#ef4444', fontSize: '16px', cursor: 'pointer', padding: '0 4px' },
  btnTagAdd: { marginTop: '12px', padding: '6px 14px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#008aa8', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: '600' },

  inputError: { borderColor: '#ef4444' },
  errorText: { color: '#ef4444', fontSize: '0.8rem', marginTop: '2px', fontWeight: '500' },
  errorBanner: { background: '#fee2e2', color: '#991b1b', padding: '12px 16px', borderRadius: '4px', marginBottom: '20px', fontSize: '0.9rem', border: '1px solid #fca5a5' },

  btnContainer: { display: 'flex', justifyContent: 'flex-end', gap: '16px', marginTop: '32px', borderTop: '1px solid #e2e8f0', paddingTop: '20px' },
  btnCancel: { padding: '10px 24px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', color: '#475569', fontWeight: '600', cursor: 'pointer', fontSize: '14px' },
  btnBig: { border: 'none', backgroundColor: '#008aa8', color: '#ffffff', padding: '10px 28px', borderRadius: '4px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }
};

export default IssueCreate;