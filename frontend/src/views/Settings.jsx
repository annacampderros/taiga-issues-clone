import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import DeleteModal from '../components/DeleteModal';

const tabs = [
  { key: 'statuses', label: 'Statuses' },
  { key: 'priorities', label: 'Priorities' },
  { key: 'types', label: 'Types' },
  { key: 'severities', label: 'Severities' },
  { key: 'tags', label: 'Tags' },
  { key: 'due_dates', label: 'Due dates' },
];

function TabNav({ active }) {
  return (
    <nav style={{ display: 'flex', gap: '8px', padding: '8px 0', marginBottom: '16px' }}>
      {tabs.map(t => (
        <Link
          key={t.key}
          to={`/settings/${t.key}`}
          style={{
            padding: '8px 12px',
            borderRadius: '6px',
            fontWeight: '600',
            textDecoration: 'none',
            backgroundColor: active === t.key ? '#e6f7fa' : 'transparent',
            color: active === t.key ? '#008aa8' : '#333',
            border: active === t.key ? '1px solid #bce7ef' : '1px solid transparent'
          }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

function IconButton({ onClick, title, children, style }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick && onClick();
      }}
      title={title}
      style={{
        background: 'transparent',
        border: 'none',
        padding: 6,
        marginLeft: 4,
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style
      }}
    >
      {children}
    </button>
  );
}

export default function Settings() {
  const location = useLocation();
  const navigate = useNavigate();

  const pathParts = location.pathname.split('/').filter(Boolean);

  const activeTab =
    pathParts.length >= 2
      ? pathParts[1]
      : pathParts[0] === 'settings'
        ? 'statuses'
        : pathParts[0] || 'statuses';

  const isStatuses = activeTab === 'statuses';
  const showSlug = activeTab !== 'tags' && activeTab !== 'due_dates';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [hoverId, setHoverId] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [editValues, setEditValues] = useState({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleteCandidates, setDeleteCandidates] = useState([]);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // CREATE
  const [createOpen, setCreateOpen] = useState(false);

  const [createValues, setCreateValues] = useState({
    name: '',
    color: '#999999',
    is_closed: false,
  });

  useEffect(() => {
    if (location.pathname === '/settings' || location.pathname === '/settings/') {
      navigate('/settings/statuses', { replace: true });
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      if (activeTab === 'due_dates') {
        setItems([]);
        setLoading(false);
        return;
      }

      try {
        const resp = await api.get(`/settings/${activeTab}/`);

        const data = Array.isArray(resp.data)
          ? resp.data
          : Array.isArray(resp.data.results)
            ? resp.data.results
            : [];

        setItems(data);

      } catch (err) {
        console.error(err);
        setError('Failed to load data');
        setItems([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeTab, location.pathname, navigate]);

  const handleCreate = async () => {
    try {

      const payload = {
        name: createValues.name,
        color: createValues.color,
      };

      if (activeTab === 'statuses') {
        payload.is_closed = createValues.is_closed;
      }

      const formData = new FormData();

      formData.append('name', createValues.name);
      formData.append('color', createValues.color);

      if (activeTab === 'statuses') {
        formData.append('is_closed', createValues.is_closed);
      }

      const resp = await api.post(
        `/settings/${activeTab}/`,
        formData
      );

      setItems(prev => [...prev, resp.data]);

      setCreateValues({
        name: '',
        color: '#999999',
        is_closed: false,
      });

      setCreateOpen(false);

    } catch (err) {

      console.error(err);

      alert(
        'Create failed: ' +
        (
          err.response?.data?.detail ||
          err.response?.data?.error ||
          err.message
        )
      );
    }
  };

  const handleDelete = async (item) => {
    setDeleteItem(item);

    if (activeTab === 'tags') {
      setDeleteCandidates([]);
      setDeleteModalOpen(true);
      return;
    }

    try {
      const resp = await api.get(`/settings/${activeTab}/`);

      const candidates = resp.data.filter(i => i.id !== item.id);

      setDeleteCandidates(candidates);

    } catch (err) {
      console.error('Failed fetching candidates', err);
      setDeleteCandidates([]);
    } finally {
      setDeleteModalOpen(true);
    }
  };

  const confirmDeleteFromModal = async (fallbackId) => {
    if (!deleteItem) return;

    setDeleteLoading(true);

    try {
      const url = `/settings/${activeTab}/${deleteItem.id}/`;

      const cfg = fallbackId
        ? { data: { fallback_id: fallbackId } }
        : {};

      await api.delete(url, cfg);

      setItems(prev => prev.filter(i => i.id !== deleteItem.id));

      setDeleteModalOpen(false);
      setDeleteItem(null);
      setDeleteCandidates([]);

    } catch (err) {
      console.error(err);

      alert(
        'Delete failed: ' +
        (
          err.response?.data
            ? JSON.stringify(err.response.data)
            : err.message
        )
      );

    } finally {
      setDeleteLoading(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);

    setEditValues({
      name: item.name ?? '',
      color: item.color ?? '',
      is_default: item.is_default ?? false,
      is_closed: item.is_closed ?? false,
      order: item.order ?? null,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValues({});
  };

  const confirmEdit = async (id) => {
    const payload = {};

    if ('name' in editValues) payload.name = editValues.name;
    if ('color' in editValues) payload.color = editValues.color;
    if ('is_default' in editValues) payload.is_default = editValues.is_default;
    if ('is_closed' in editValues) payload.is_closed = editValues.is_closed;
    if ('order' in editValues && editValues.order !== null) payload.order = editValues.order;

    try {
      const resp = await api.patch(`/settings/${activeTab}/${id}/`, payload);

      setItems(prev =>
        prev.map(it => (it.id === id ? resp.data : it))
      );

      setEditingId(null);
      setEditValues({});

    } catch (err) {
      console.error(err);

      alert(
        'Update failed: ' +
        (
          err.response?.data
            ? JSON.stringify(err.response.data)
            : err.message
        )
      );
    }
  };

  const renderCell = (item, field) => {
    const editing = editingId === item.id;

    if (!editing) {

      if (field === 'color') {
        return (
          <div
            style={{
              display: 'inline-block',
              width: 28,
              height: 28,
              borderRadius: 6,
              backgroundColor: item.color || '#999',
              border: '1px solid #ddd'
            }}
          />
        );
      }

      if (field === 'name') {
        return <span title={item.name}>{item.name}</span>;
      }

      if (field === 'slug') {
        return (
          <span title={item.key || item.slug || ''}>
            {item.key || item.slug || ''}
          </span>
        );
      }

      if (field === 'is_closed') {
        return (
          <input
            type="checkbox"
            checked={!!item.is_closed}
            readOnly
          />
        );
      }

      return <span>{item[field]}</span>;

    } else {

      if (field === 'color') {
        return (
          <input
            type="color"
            value={editValues.color || '#999999'}
            onChange={(e) =>
              setEditValues(prev => ({
                ...prev,
                color: e.target.value
              }))
            }
            style={{
              width: 36,
              height: 28,
              border: 'none',
              padding: 0,
              background: 'transparent',
              cursor: 'pointer'
            }}
          />
        );
      }

      if (field === 'name') {
        return (
          <input
            type="text"
            value={editValues.name || ''}
            onChange={(e) =>
              setEditValues(prev => ({
                ...prev,
                name: e.target.value
              }))
            }
            style={{
              width: '100%',
              padding: '6px 8px',
              boxSizing: 'border-box'
            }}
          />
        );
      }

      if (field === 'slug') {
        return (
          <span style={{ color: '#888' }}>
            {item.key || item.slug || ''}
          </span>
        );
      }

      if (field === 'is_closed') {
        return (
          <input
            type="checkbox"
            checked={!!editValues.is_closed}
            onChange={(e) =>
              setEditValues(prev => ({
                ...prev,
                is_closed: e.target.checked
              }))
            }
          />
        );
      }

      return <span>{item[field]}</span>;
    }
  };

  const tableHeaderStyle = {
    padding: '12px 16px',
    textAlign: 'left',
    fontWeight: 600,
    verticalAlign: 'middle',
    boxSizing: 'border-box',
    lineHeight: '20px'
  };

  const tableCellStyle = {
    padding: '12px 16px',
    verticalAlign: 'middle',
    boxSizing: 'border-box',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineHeight: '20px',
    position: 'relative'
  };

  return (
    <div style={{ padding: '10px 0' }}>

      <h2 style={{ color: '#008aa8' }}>
        Settings
      </h2>

      <div
        style={{
          background: '#fafafa',
          padding: '14px',
          borderRadius: 8,
          border: '1px solid #eee',
          marginBottom: 16
        }}
      >
        <p style={{ margin: 0, color: '#555' }}>
          Configure statuses, priorities, types,
          severities, tags and due dates for issues.
        </p>
      </div>

      <TabNav active={activeTab} />

      {activeTab !== 'due_dates' && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginBottom: 16
          }}
        >
          <button
            onClick={() => setCreateOpen(prev => !prev)}
            style={{
              background: '#008aa8',
              color: 'white',
              border: 'none',
              padding: '10px 16px',
              borderRadius: 6,
              cursor: 'pointer',
              fontWeight: 600
            }}
          >
            {createOpen
              ? 'Cancel'
              : `+ Create ${activeTab.slice(0, -1)}`
            }
          </button>
        </div>
      )}

      <section
        style={{
          background: 'white',
          padding: 16,
          borderRadius: 8,
          border: '1px solid #e6eef0'
        }}
      >

        {loading ? (
          <div>Loading...</div>

        ) : error ? (
          <div style={{ color: 'red' }}>{error}</div>

        ) : activeTab === 'due_dates' ? (

          <div style={{ color: '#666' }}>
            No content for Due dates yet.
          </div>

        ) : (
          <div style={{ position: 'relative' }}>

            {createOpen && (
              <div
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: 8,
                  padding: 16,
                  marginBottom: 16,
                  background: '#fafafa'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                    flexWrap: 'wrap'
                  }}
                >

                  <input
                    type="text"
                    placeholder="Name"
                    value={createValues.name}
                    onChange={(e) =>
                      setCreateValues(prev => ({
                        ...prev,
                        name: e.target.value
                      }))
                    }
                    style={{
                      padding: '10px 12px',
                      border: '1px solid #d1d5db',
                      borderRadius: 6,
                      minWidth: 220
                    }}
                  />

                  <input
                    type="color"
                    value={createValues.color}
                    onChange={(e) =>
                      setCreateValues(prev => ({
                        ...prev,
                        color: e.target.value
                      }))
                    }
                    style={{
                      width: 44,
                      height: 44,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer'
                    }}
                  />

                  {activeTab === 'statuses' && (
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={createValues.is_closed}
                        onChange={(e) =>
                          setCreateValues(prev => ({
                            ...prev,
                            is_closed: e.target.checked
                          }))
                        }
                      />
                      Closed
                    </label>
                  )}

                  <button
                    onClick={handleCreate}
                    style={{
                      background: '#059669',
                      color: 'white',
                      border: 'none',
                      padding: '10px 16px',
                      borderRadius: 6,
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    Create
                  </button>

                </div>
              </div>
            )}

            <table
              className="settings-table"
              style={{
                width: '100%',
                tableLayout: 'fixed',
                borderCollapse: 'collapse'
              }}
            >

              <colgroup>
                <col style={{ width: '64px' }} />
                <col style={{ width: '40%' }} />
                {showSlug && <col style={{ width: '40%' }} />}
                {isStatuses && <col style={{ width: '80px' }} />}
                <col style={{ width: '84px' }} />
              </colgroup>

              <thead>
                <tr
                  style={{
                    textAlign: 'left',
                    borderBottom: '2px solid #eee'
                  }}
                >
                  <th style={tableHeaderStyle}>Color</th>

                  <th style={{
                    ...tableHeaderStyle,
                    paddingLeft: '36px'
                  }}>
                    Name
                  </th>

                  {showSlug && (
                    <th style={{
                      ...tableHeaderStyle,
                      paddingLeft: '36px'
                    }}>
                      Slug
                    </th>
                  )}

                  {isStatuses && (
                    <th style={tableHeaderStyle}>
                      Closed?
                    </th>
                  )}

                  <th style={{
                    ...tableHeaderStyle,
                    textAlign: 'right'
                  }} />
                </tr>
              </thead>

              <tbody>

                {items.map(item => (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: '1px solid #f2f6f8',
                      background: '#fff',
                      position: 'relative'
                    }}
                    onMouseEnter={() => setHoverId(item.id)}
                    onMouseLeave={() =>
                      setHoverId(prev =>
                        prev === item.id ? null : prev
                      )
                    }
                  >

                    <td style={tableCellStyle}>
                      {renderCell(item, 'color')}
                    </td>

                    <td style={{
                      ...tableCellStyle,
                      paddingLeft: '36px'
                    }}>
                      {renderCell(item, 'name')}
                    </td>

                    {showSlug && (
                      <td style={{
                        ...tableCellStyle,
                        paddingLeft: '36px'
                      }}>
                        {renderCell(item, 'slug')}
                      </td>
                    )}

                    {isStatuses && (
                      <td style={{
                        ...tableCellStyle,
                        textAlign: 'center'
                      }}>
                        {renderCell(item, 'is_closed')}
                      </td>
                    )}

                    <td style={{
                      ...tableCellStyle,
                      width: '84px',
                      textAlign: 'right',
                      paddingRight: '12px'
                    }}>
                      {(hoverId === item.id || editingId === item.id) && (
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: 4,
                            alignItems: 'center'
                          }}
                        >

                          {editingId === item.id ? (
                            <>
                              <IconButton
                                onClick={() => confirmEdit(item.id)}
                                title="Confirm"
                              >
                                ✅
                              </IconButton>

                              <IconButton
                                onClick={cancelEdit}
                                title="Cancel"
                              >
                                ❌
                              </IconButton>
                            </>
                          ) : (
                            <>
                              <IconButton
                                onClick={() => startEdit(item)}
                                title="Edit"
                              >
                                ✏️
                              </IconButton>

                              <IconButton
                                onClick={() => handleDelete(item)}
                                title="Delete"
                              >
                                🗑️
                              </IconButton>
                            </>
                          )}

                        </div>
                      )}
                    </td>

                  </tr>
                ))}

              </tbody>
            </table>
          </div>
        )}

        <DeleteModal
          open={deleteModalOpen}
          resource={activeTab}
          item={deleteItem}
          candidates={deleteCandidates}
          loading={deleteLoading}
          onClose={() => {
            setDeleteModalOpen(false);
            setDeleteItem(null);
            setDeleteCandidates([]);
          }}
          onConfirm={(fallback) =>
            confirmDeleteFromModal(fallback)
          }
        />

      </section>
    </div>
  );
}