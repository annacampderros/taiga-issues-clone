import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const IssueBulkCreate = () => {
  const navigate = useNavigate();

  // --- ESTATS DEL TEXT I INTERFICIE ---
  const [bulkText, setBulkText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState(null); // Per mostrar què s'ha creat o si hi ha errors parcials
  const [errorGlobal, setErrorGlobal] = useState(null);

  // --- METADADES PREDETERMINADES DES DE L'API ---
  const [defaultStatusId, setDefaultStatusId] = useState(null);
  const [defaultPriorityId, setDefaultPriorityId] = useState(null);
  const [defaultSeverityId, setDefaultSeverityId] = useState(null);
  const [defaultTypeId, setDefaultTypeId] = useState(null);
  const [loadingDefaults, setLoadingDefaults] = useState(true);

  // Carreguem les metadades per buscar les que tenen "is_default: true"
  useEffect(() => {
    const fetchDefaults = async () => {
      try {
        setLoadingDefaults(true);
        const safeFetch = async (url) => {
          try {
            const res = await api.get(url); // 🟢 Corregit: afegit 'const'
            return res.data;
          } catch {
            return [];
          }
        };

        const [statuses, priorities, severities, types] = await Promise.all([
          safeFetch('/issue-statuses/'),
          safeFetch('/issue-priorities/'),
          safeFetch('/issue-severities/'),
          safeFetch('/issue-types/')
        ]);

        setDefaultStatusId(statuses.find(s => s.is_default)?.id || statuses[0]?.id || null);
        setDefaultPriorityId(priorities.find(p => p.is_default)?.id || priorities[0]?.id || null);
        setDefaultSeverityId(severities.find(s => s.is_default)?.id || severities[0]?.id || null);
        setDefaultTypeId(types.find(t => t.is_default)?.id || types[0]?.id || null);

      } catch (err) {
        console.error("Error loading default values:", err);
      } finally {
        setLoadingDefaults(false);
      }
    };
    fetchDefaults();
  }, []);

  const linesCount = bulkText
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!bulkText.trim()) return;

    setIsSubmitting(true);
    setResult(null);
    setErrorGlobal(null);

    const lines = bulkText.split('\n').map(line => line.trim()).filter(line => line.length > 0);

    if (lines.length === 0) {
      setErrorGlobal("Please write at least the title of an issue.");
      setIsSubmitting(false);
      return;
    }

    const payload = lines.map(lineTitle => ({
      title: lineTitle,
      description: "Created using bulk insertion.",
      status: defaultStatusId ? Number(defaultStatusId) : null,
      priority: defaultPriorityId ? Number(defaultPriorityId) : null,
      severity: defaultSeverityId ? Number(defaultSeverityId) : null,
      type: defaultTypeId ? Number(defaultTypeId) : null,
      assignee: null,
      tags: []
    }));

    try {
      const response = await api.post('/issues/bulk/', payload);

      setResult({
        success: true,
        createdCount: response.data.created?.length || 0,
        errors: response.data.errors || []
      });
      setBulkText('');

    } catch (err) {
      console.error("Error in Bulk insert:", err);

      if (err.response && err.response.data) {
        setResult({
          success: false,
          createdCount: err.response.data.created?.length || 0,
          errors: err.response.data.errors || []
        });
      } else {
        setErrorGlobal("Critical server connection error.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingDefaults) return <div style={styles.centerText}>Loading system configuration...</div>;

  return (
    <div style={styles.mainContainer}>
      <div style={styles.headerSection}>
        <h1 style={styles.h1}>New bulk insert</h1>
      </div>

      {errorGlobal && <div style={styles.errorBanner}>{errorGlobal}</div>}

      {result && (
        <div style={result.errors.length === 0 ? styles.successBanner : styles.warningBanner}>
          <div>
            <strong>{result.createdCount} issues created correctly!</strong>
            {result.errors.length > 0 && (
              <div style={{ marginTop: '4px', fontSize: '13px' }}>
                {result.errors.length} lines failed due to server validation errors.
              </div>
            )}
          </div>
          <button onClick={() => navigate('/issues')} style={styles.btnInlineGo}>Go to list</button>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={styles.formGroup}>
          <textarea
            style={styles.bulkTextarea}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            disabled={isSubmitting}
            required
          />
        </div>

        <div style={styles.btnContainer}>
          <button type="button" style={styles.btnCancel} onClick={() => navigate('/issues')} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" style={styles.btnBig} disabled={isSubmitting || linesCount === 0}>
            {isSubmitting ? 'Creating...' : `Create ${linesCount} ${linesCount === 1 ? 'Issue' : 'Issues'} in bulk`}
          </button>
        </div>
      </form>
    </div>
  );
};

const styles = {
  mainContainer: { padding: '24px 32px', maxWidth: '800px', margin: '0 auto', background: '#ffffff', borderRadius: '8px', boxSizing: 'border-box' },
  centerText: { padding: '50px', textAlign: 'center', color: '#2e3440', fontSize: '1.2rem', fontWeight: '500' },
  headerSection: { marginBottom: '24px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' },
  h1: { margin: 0, fontWeight: '600', color: '#2e3440', fontSize: '1.8rem' },

  formGroup: { display: 'flex', flexDirection: 'column', marginTop: '16px' },
  bulkTextarea: { width: '100%', minHeight: '300px', padding: '16px', border: '2px solid #cbd5e1', borderRadius: '6px', fontSize: '15px', outline: 'none', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit', color: '#2e3440', backgroundColor: '#ffffff', lineHeight: '1.6' },

  errorBanner: { background: '#fee2e2', color: '#991b1b', padding: '12px 16px', borderRadius: '4px', marginBottom: '20px', fontSize: '14px', border: '1px solid #fca5a5' },
  successBanner: { background: '#f0fdf4', color: '#166534', padding: '16px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px', border: '1px solid #bbf7d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  warningBanner: { background: '#fffbeb', color: '#92400e', padding: '16px', borderRadius: '6px', marginBottom: '20px', fontSize: '14px', border: '1px solid #fef3c7', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  btnInlineGo: { backgroundColor: '#1e293b', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: '4px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' },

  btnContainer: { display: 'flex', justifyContent: 'flex-end', gap: '16px', marginTop: '24px', borderTop: '1px solid #e2e8f0', paddingTop: '20px' },
  btnCancel: { padding: '10px 24px', backgroundColor: '#e2e8f0', border: 'none', borderRadius: '4px', color: '#475569', fontWeight: '600', cursor: 'pointer', fontSize: '14px' },
  btnBig: { border: 'none', backgroundColor: '#008aa8', color: '#ffffff', padding: '10px 28px', borderRadius: '4px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }
};

export default IssueBulkCreate;