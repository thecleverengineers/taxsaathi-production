import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../components/AuthContext';
import Icon from '../components/Icons';
import { EmptyState, PageIntro, PageLoader, StatusBadge } from '../components/Ui';
import { money } from '../lib/format';
import './admin-service-detail.css';

const serviceSections = [
  { key: 'types', label: 'Included', heading: 'What is included', empty: 'No included items yet.', fields: [
    { key: 'title', label: 'Item title', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'sort_order', label: 'Display order', type: 'number' },
    { key: 'is_active', label: 'Visible on the public page', type: 'checkbox', defaultValue: true }
  ] },
  { key: 'requirements', label: 'Requirements', heading: 'Documents and information', empty: 'No requirements added yet.', fields: [
    { key: 'label', label: 'Requirement', required: true },
    { key: 'is_required', label: 'Required from the client', type: 'checkbox', defaultValue: true },
    { key: 'sort_order', label: 'Display order', type: 'number' }
  ] },
  { key: 'benefits', label: 'Benefits', heading: 'Service benefits', empty: 'No benefits added yet.', fields: [
    { key: 'title', label: 'Benefit title', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'sort_order', label: 'Display order', type: 'number' },
    { key: 'is_active', label: 'Visible on the public page', type: 'checkbox', defaultValue: true }
  ] },
  { key: 'reviews', label: 'Reviews', heading: 'Customer reviews', empty: 'No reviews added yet.', fields: [
    { key: 'name', label: 'Customer name', required: true },
    { key: 'designation', label: 'Role or business' },
    { key: 'quote', label: 'Review', type: 'textarea', required: true },
    { key: 'sort_order', label: 'Display order', type: 'number' },
    { key: 'is_active', label: 'Visible on the public page', type: 'checkbox', defaultValue: true }
  ] },
  { key: 'banners', label: 'Banners', heading: 'Service images', empty: 'No service images added yet.', fields: [
    { key: 'image', label: 'Image URL or site path', required: true },
    { key: 'sort_order', label: 'Display order', type: 'number' },
    { key: 'is_active', label: 'Visible on the public page', type: 'checkbox', defaultValue: true }
  ] }
];

function asChecked(value) {
  return value === true || Number(value) === 1;
}

function serviceForm(service) {
  return {
    title: service.title || '',
    slug: service.slug || '',
    service_category_id: String(service.service_category_id || service.category?.id || ''),
    filing_fee: service.filing_fee ?? 0,
    turnaround_days: service.turnaround_days ?? 7,
    icon: service.icon || '',
    sort_order: service.sort_order ?? 0,
    excerpt: service.excerpt || '',
    description: service.description || '',
    is_featured: asChecked(service.is_featured),
    is_active: asChecked(service.is_active)
  };
}

function emptyChild(section) {
  return section.fields.reduce((value, field) => ({
    ...value,
    [field.key]: field.type === 'checkbox' ? Boolean(field.defaultValue) : field.type === 'number' ? 0 : ''
  }), {});
}

function childHeading(section, row) {
  if (section.key === 'requirements') return row.label || 'Requirement';
  if (section.key === 'reviews') return row.name || 'Customer review';
  if (section.key === 'banners') return row.image || 'Service image';
  return row.title || section.heading;
}

export default function AdminServiceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const canManage = user?.role?.slug === 'admin';
  const [service, setService] = useState(null);
  const [form, setForm] = useState(null);
  const [categories, setCategories] = useState([]);
  const [childRows, setChildRows] = useState({});
  const [activeTab, setActiveTab] = useState('overview');
  const [childDraft, setChildDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    setService(null);
    setForm(null);
    setLoadError('');
    const calls = serviceSections.map((section) => api('/admin/services/' + id + '/' + section.key));
    Promise.all([
      api('/admin/services/' + id + '/catalog'),
      api('/admin/categories'),
      ...calls
    ]).then((results) => {
      if (!current) return;
      const nextService = results[0]?.service;
      if (!nextService) throw new Error('Service not found.');
      setService(nextService);
      setForm(serviceForm(nextService));
      setCategories(results[1]?.categories || []);
      const rows = {};
      serviceSections.forEach((section, index) => { rows[section.key] = results[index + 2]?.rows || []; });
      setChildRows(rows);
    }).catch((error) => {
      if (current) setLoadError(error.message || 'Could not load this service.');
    });
    return () => { current = false; };
  }, [id]);

  const selectedSection = useMemo(
    () => serviceSections.find((section) => section.key === activeTab),
    [activeTab]
  );

  if (!service && !loadError) return <PageLoader label="Loading service details…" />;
  if (!service) return <div className="workspace-page"><EmptyState title="Service not found." text={loadError} action={<Link className="button dark" to="/admin/services">Back to services</Link>} /></div>;

  function updateForm(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveService(event) {
    event.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    setMessage('');
    const payload = {
      title: String(form.title || '').trim(),
      slug: String(form.slug || '').trim(),
      service_category_id: Number(form.service_category_id) || null,
      filing_fee: Number(form.filing_fee) || 0,
      turnaround_days: Math.max(1, Number(form.turnaround_days) || 1),
      icon: String(form.icon || '').trim(),
      sort_order: Number(form.sort_order) || 0,
      excerpt: String(form.excerpt || '').trim(),
      description: String(form.description || ''),
      is_featured: form.is_featured ? 1 : 0,
      is_active: form.is_active ? 1 : 0
    };
    try {
      await api('/admin/services/' + id, { method: 'PATCH', body: payload });
      const refreshed = await api('/admin/services/' + id + '/catalog');
      setService(refreshed.service);
      setForm(serviceForm(refreshed.service));
      setMessage('Service details saved.');
    } catch (error) {
      setMessage(error.message || 'Could not save service details.');
    } finally {
      setSaving(false);
    }
  }

  function openChildEditor(section, row = null) {
    setActiveTab(section.key);
    setChildDraft({ sectionKey: section.key, item: row ? { ...row, ...Object.fromEntries(section.fields.filter((field) => field.type === 'checkbox').map((field) => [field.key, asChecked(row[field.key])])) } : emptyChild(section) });
  }

  async function saveChild(event) {
    event.preventDefault();
    if (!canManage || !childDraft || saving) return;
    const section = serviceSections.find((item) => item.key === childDraft.sectionKey);
    if (!section) return;
    const payload = {};
    section.fields.forEach((field) => {
      const value = childDraft.item[field.key];
      payload[field.key] = field.type === 'checkbox' ? (value ? 1 : 0) : field.type === 'number' ? (Number(value) || 0) : String(value ?? '').trim();
    });
    setSaving(true);
    setMessage('');
    try {
      const isEditing = Boolean(childDraft.item.id);
      const endpoint = '/admin/services/' + id + '/' + section.key + (isEditing ? '/' + childDraft.item.id : '');
      const result = await api(endpoint, { method: isEditing ? 'PATCH' : 'POST', body: payload });
      const savedRow = result.row;
      setChildRows((current) => ({
        ...current,
        [section.key]: isEditing
          ? (current[section.key] || []).map((row) => Number(row.id) === Number(savedRow.id) ? savedRow : row)
          : [...(current[section.key] || []), savedRow]
      }));
      setChildDraft(null);
      setMessage(section.heading + ' updated.');
    } catch (error) {
      setMessage(error.message || 'Could not save this item.');
    } finally {
      setSaving(false);
    }
  }

  const serviceFields = [
    { key: 'title', label: 'Service name', required: true },
    { key: 'slug', label: 'URL slug', required: true },
    { key: 'service_category_id', label: 'Category', type: 'select', options: categories.map((category) => ({ value: String(category.id), label: category.title })) },
    { key: 'filing_fee', label: 'Starting fee (INR)', type: 'number' },
    { key: 'turnaround_days', label: 'Turnaround time (days)', type: 'number' },
    { key: 'icon', label: 'Service image or icon path' },
    { key: 'sort_order', label: 'Catalogue order', type: 'number' },
    { key: 'excerpt', label: 'Short summary', type: 'textarea' },
    { key: 'description', label: 'Full service description', type: 'textarea', wide: true },
    { key: 'is_featured', label: 'Featured in the public catalogue', type: 'checkbox' },
    { key: 'is_active', label: 'Available for applications', type: 'checkbox' }
  ];

  return (
    <div className="workspace-page service-admin-page">
      <div className="detail-back-row">
        <Link className="back-button" to="/admin/services"><Icon name="chevronLeft" size={16} /> Back to services</Link>
        <span>Service #{service.id}</span>
      </div>
      <PageIntro eyebrow="Service management" title={service.title} text="Manage this service’s public details, availability, and supporting catalogue content." />
      <div className="service-admin-summary">
        <div><span>Starting fee</span><strong>{money(service.filing_fee)}</strong></div>
        <div><span>Turnaround</span><strong>{service.turnaround_days || 7} days</strong></div>
        <div><span>Category</span><strong>{service.category?.title || 'Uncategorised'}</strong></div>
        <div><span>Status</span><StatusBadge value={asChecked(service.is_active) ? 'active' : 'inactive'} /></div>
      </div>
      {!canManage && <div className="service-admin-readonly">You can view this catalogue entry. Only administrators can make changes.</div>}
      {message && <div className="form-message success">{message}</div>}
      <div className="service-admin-tabs" role="tablist" aria-label="Service detail sections">
        <button type="button" role="tab" aria-selected={activeTab === 'overview'} className={activeTab === 'overview' ? 'active' : ''} onClick={() => { setActiveTab('overview'); setChildDraft(null); }}>Overview</button>
        {serviceSections.map((section) => (
          <button type="button" role="tab" aria-selected={activeTab === section.key} className={activeTab === section.key ? 'active' : ''} key={section.key} onClick={() => { setActiveTab(section.key); setChildDraft(null); }}>
            {section.label}<span>{(childRows[section.key] || []).length}</span>
          </button>
        ))}
      </div>
      {activeTab === 'overview' && (
        <form className="panel service-admin-form" onSubmit={saveService}>
          <div className="panel-heading"><div><span className="eyebrow">Catalogue record</span><h3>Service details</h3></div><StatusBadge value={asChecked(service.is_featured) ? 'featured' : 'standard'} /></div>
          <div className="service-admin-fields">
            {serviceFields.map((field) => (
              <label className={'service-admin-field' + (field.wide ? ' wide' : '') + (field.type === 'checkbox' ? ' toggle' : '')} key={field.key}>
                <span>{field.label}</span>
                {field.type === 'textarea' ? <textarea rows={field.wide ? 8 : 3} value={form[field.key]} required={field.required} disabled={!canManage} onChange={(event) => updateForm(field.key, event.target.value)} /> :
                  field.type === 'select' ? <select value={form[field.key]} disabled={!canManage} onChange={(event) => updateForm(field.key, event.target.value)}><option value="">Select category</option>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> :
                  field.type === 'checkbox' ? <span className="service-admin-check"><input type="checkbox" checked={Boolean(form[field.key])} disabled={!canManage} onChange={(event) => updateForm(field.key, event.target.checked)} /><span>{form[field.key] ? 'On' : 'Off'}</span></span> :
                  <input type={field.type || 'text'} min={field.type === 'number' ? 0 : undefined} required={field.required} value={form[field.key]} disabled={!canManage} onChange={(event) => updateForm(field.key, event.target.value)} />}
              </label>
            ))}
          </div>
          {canManage && <div className="inline-actions service-admin-actions"><button className="button dark" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save service details'}</button></div>}
        </form>
      )}
      {selectedSection && (
        <div className="service-admin-content">
          <section className="panel">
            <div className="panel-heading"><div><span className="eyebrow">Public service page</span><h3>{selectedSection.heading}</h3></div>{canManage && <button className="button dark small" type="button" onClick={() => openChildEditor(selectedSection)}><Icon name="plus" size={15} /> Add item</button>}</div>
            {childDraft?.sectionKey === selectedSection.key && (
              <form className="service-admin-child-editor" onSubmit={saveChild}>
                <h4>{childDraft.item.id ? 'Edit item' : 'Add item'}</h4>
                <div className="service-admin-fields">
                  {selectedSection.fields.map((field) => (
                    <label className={'service-admin-field' + (field.type === 'textarea' ? ' wide' : '') + (field.type === 'checkbox' ? ' toggle' : '')} key={field.key}>
                      <span>{field.label}</span>
                      {field.type === 'textarea' ? <textarea rows={3} required={field.required} value={childDraft.item[field.key] ?? ''} onChange={(event) => setChildDraft((current) => ({ ...current, item: { ...current.item, [field.key]: event.target.value } }))} /> :
                        field.type === 'checkbox' ? <span className="service-admin-check"><input type="checkbox" checked={Boolean(childDraft.item[field.key])} onChange={(event) => setChildDraft((current) => ({ ...current, item: { ...current.item, [field.key]: event.target.checked } }))} /><span>{childDraft.item[field.key] ? 'On' : 'Off'}</span></span> :
                        <input type={field.type || 'text'} min={field.type === 'number' ? 0 : undefined} required={field.required} value={childDraft.item[field.key] ?? ''} onChange={(event) => setChildDraft((current) => ({ ...current, item: { ...current.item, [field.key]: event.target.value } }))} />}
                    </label>
                  ))}
                </div>
                <div className="inline-actions service-admin-actions">
                  <button className="button light" type="button" onClick={() => setChildDraft(null)}>Cancel</button>
                  <button className="button dark" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save item'}</button>
                </div>
              </form>
            )}
            {(childRows[selectedSection.key] || []).length ? (
              <div className="service-admin-item-list">
                {(childRows[selectedSection.key] || []).map((row) => (
                  <div className="service-admin-item" key={row.id}>
                    <div><strong>{childHeading(selectedSection, row)}</strong><small>{selectedSection.key === 'requirements' ? (asChecked(row.is_required) ? 'Required document' : 'Optional document') : selectedSection.key === 'reviews' ? (row.designation || row.quote || '') : selectedSection.key === 'banners' ? 'Service page image' : (row.description || '')}</small></div>
                    <div className="service-admin-item-actions"><StatusBadge value={row.is_active === undefined || asChecked(row.is_active) ? 'active' : 'inactive'} />{canManage && <button className="icon-link" type="button" aria-label={'Edit ' + childHeading(selectedSection, row)} onClick={() => openChildEditor(selectedSection, row)}><Icon name="edit" size={16} /></button>}</div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title={selectedSection.empty} />}
          </section>
        </div>
      )}
    </div>
  );
}
