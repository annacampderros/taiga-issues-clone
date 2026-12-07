import React, { useEffect, useState } from 'react';

export default function DeleteModal({
  open,
  resource,
  item,
  candidates = [],
  loading = false,
  onClose,
  onConfirm
}) {
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!open) return;
    if (resource !== 'tags') {
      setSelected(candidates && candidates.length > 0 ? candidates[0].id : null);
    } else {
      setSelected(null);
    }
  }, [open, resource, candidates]);

  if (!open) return null;

  const isTag = resource === 'tags';

  const handleConfirm = () => {
    if (!isTag && !selected) return;
    onConfirm(isTag ? null : selected);
  };

  return (
    <div style={overlayStyle} role="dialog" aria-modal="true">
      <div style={modalStyle}>
        <header style={headerStyle}>
          <h3 style={{ margin: 0, color: '#0b7285' }}>
            {isTag ? 'Delete tag' : 'Delete item'}
          </h3>
        </header>

        <div style={{ padding: '12px 20px' }}>
          {isTag ? (
            <p>Are you sure you want to delete tag "<strong>{item?.name}</strong>"?</p>
          ) : (
            <>
              <p>
                Confirm delete. All issues that have this attribute will be reassigned to another item.
              </p>

              <div style={{ marginTop: 8 }}>
                <label style={{ display: 'block', marginBottom: 6, color: '#333' }}>
                  Reassign to:
                </label>

                <select
                  value={selected ?? ''}
                  onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : null)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid #d1d5db',
                    fontSize: 14,
                    boxSizing: 'border-box'
                  }}
                >
                  {candidates.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {(!candidates || candidates.length === 0) && (
                  <div style={{ marginTop: 8, color: '#a00' }}>
                    No available targets to reassign — deletion may fail on server.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <footer style={footerStyle}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 12px',
              borderRadius: 6,
              background: 'transparent',
              border: '1px solid #cbd5e1',
              cursor: 'pointer',
              marginRight: 8
            }}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            onClick={handleConfirm}
            style={{
              padding: '8px 12px',
              borderRadius: 6,
              background: '#ef4444',
              color: 'white',
              border: 'none',
              cursor: (loading || (!isTag && !selected)) ? 'not-allowed' : 'pointer',
              opacity: (loading || (!isTag && !selected)) ? 0.6 : 1
            }}
            disabled={loading || (!isTag && !selected)}
          >
            {loading ? 'Deleting...' : 'Confirm'}
          </button>
        </footer>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.35)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 9999,
};

const modalStyle = {
  width: 520,
  maxWidth: '94%',
  background: '#fff',
  borderRadius: 10,
  boxShadow: '0 8px 30px rgba(0,0,0,0.15)',
  overflow: 'hidden',
  fontFamily: 'system-ui, Roboto, Arial, sans-serif'
};

const headerStyle = {
  padding: '12px 20px',
  borderBottom: '1px solid #eef2f7',
  background: '#fbfcfd'
};

const footerStyle = {
  padding: '12px 20px',
  borderTop: '1px solid #eef2f7',
  display: 'flex',
  justifyContent: 'flex-end'
};