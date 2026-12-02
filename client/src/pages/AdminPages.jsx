import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, assetUrl } from '../lib/api';
import { useAuth } from '../components/AuthContext';
import Icon from '../components/Icons';
import { EmptyState, PageIntro, PageLoader, StatCard, StatusBadge, Table } from '../components/Ui';
import { dateLabel, money } from '../lib/format';

export function AdminUsersPage() {
  const [users, setUsers] = useState(null); const [search, setSearch] = useState('');
  useEffect(() => { api('/admin/users').then((payload) => setUsers(payload.users || [])).catch(() => setUsers([])); }, []);
  if (!users) return <PageLoader />;
  const rows = users.filter((user) => !search || JSON.stringify(user).toLowerCase().includes(search.toLowerCase()));
  async function toggle(id) { const result = await api(`/admin/users/${id}/toggle`, { method: 'POST' }); setUsers((current) => current.map((user) => user.id === id ? { ...user, ...result.user } : user)); }
  return <div className="workspace-page"><PageIntro eyebrow="Administration" title="Users and roles" text="Manage the migrated user directory and open any account for workflow, permissions, and audit detail." /><div className="filter-panel"><div className="search-field compact"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or phone…" /></div><span className="result-count">{rows.length} users</span></div><Table rows={rows} empty="No users found." columns={[{ key: 'name', label: 'User', render: (user) => <Link className="table-person table-link" to={`/admin/users/${user.id}`}><span className="avatar small">{user.name?.slice(0, 1)}</span><span><strong>{user.name}</strong><small>{user.email || user.phone}</small></span></Link> }, { key: 'role', label: 'Role', render: (user) => <span className="role-pill">{user.role?.name || 'Unassigned'}</span> }, { key: 'is_active', label: 'Status', render: (user) => <StatusBadge value={Number(user.is_active) ? 'active' : 'inactive'} /> }, { key: 'id', label: 'Action', render: (user) => <button className="button light small" onClick={() => toggle(user.id)}>{Number(user.is_active) ? 'Disable' : 'Enable'}</button> }]} /></div>;
}

export function AdminServicesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = user?.role?.slug === 'admin';
  const [services, setServices] = useState(null);
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api('/admin/services').then((payload) => setServices(payload.services || [])).catch(() => setServices([]));
  }, []);

  if (!services) return <PageLoader />;

  async function save(event) {
    event.preventDefault();
    try {
      const result = await api('/admin/services', { method: 'POST', body: editing });
      setServices((current) => [...current, result.service]);
      setEditing(null);
      setMessage('Service created.');
      navigate('/admin/services/' + result.service.id);
    } catch (error) {
      setMessage(error.message);
    }
  }

  return <div className="workspace-page">
    <PageIntro eyebrow="Catalogue management" title="Services" text="Open a service to manage its details and public catalogue content." actions={canManage && <button className="button dark" onClick={() => setEditing({ title: '', filing_fee: 0, excerpt: '', description: '' })}><Icon name="plus" size={16} /> Add service</button>} />
    {message && <div className="form-message success">{message}</div>}
    <div className="admin-service-grid">{services.map((service) =>
      <Link className="admin-service-card admin-service-link" key={service.id} to={'/admin/services/' + service.id} aria-label={'Manage ' + service.title}>
        <div className="service-card-meta"><span>{service.category?.title || 'Service'}</span><StatusBadge value={service.is_active ? 'active' : 'inactive'} /></div>
        <h3>{service.title}</h3>
        <p>{service.excerpt || 'No excerpt configured.'}</p>
        <div className="admin-service-bottom"><strong>{money(service.filing_fee)}</strong><span>Manage service <Icon name="chevronRight" size={15} /></span></div>
      </Link>
    )}</div>
    {canManage && editing && <div className="modal-backdrop"><form className="modal-card" onSubmit={save}>
      <div className="panel-heading"><div><span className="eyebrow">Catalogue editor</span><h3>Add service</h3></div><button type="button" className="icon-link" onClick={() => setEditing(null)}><Icon name="close" /></button></div>
      <label>Title<input required value={editing.title || ''} onChange={(event) => setEditing({ ...editing, title: event.target.value })} /></label>
      <label>Fee<input type="number" value={editing.filing_fee || 0} onChange={(event) => setEditing({ ...editing, filing_fee: event.target.value })} /></label>
      <label>Excerpt<textarea value={editing.excerpt || ''} onChange={(event) => setEditing({ ...editing, excerpt: event.target.value })} /></label>
      <label>Description<textarea rows="5" value={editing.description || ''} onChange={(event) => setEditing({ ...editing, description: event.target.value })} /></label>
      <div className="inline-actions"><button type="button" className="button light" onClick={() => setEditing(null)}>Cancel</button><button className="button dark" type="submit">Create service</button></div>
    </form></div>}
  </div>;
}

export function AdminReportsPage() {
  const { user } = useAuth();
  const isExecutive = user?.role?.slug === 'executive';
  const [data, setData] = useState(null);
  useEffect(() => { api('/admin/reports').then(setData).catch(() => setData({ summary: {}, statuses: [], topServices: [], orders: [] })); }, []);
  if (!data) return <PageLoader />;
  const max = Math.max(1, ...(data.statuses || []).map((item) => item.total));
  return <div className="workspace-page"><PageIntro eyebrow={isExecutive ? 'My performance' : 'Advanced reports'} title={isExecutive ? 'My reports' : 'Reports and performance'} text={isExecutive ? 'Review analytics for orders assigned to your executive account only.' : 'A Mongo-backed view of the authorized order, service, and payment records.'} actions={<a className="button light" href="/api/admin/reports.csv"><Icon name="file" size={16} /> Export CSV</a>} /><div className="stats-grid report-stats"><StatCard label={isExecutive ? 'Assigned orders' : 'Orders'} value={data.summary.orders || 0} icon="orders" tone="indigo" /><StatCard label={isExecutive ? 'Assigned value' : 'Revenue value'} value={money(data.summary.revenue)} icon="revenue" tone="cyan" /><StatCard label="Average order" value={money(data.summary.average)} icon="trending" tone="violet" /><StatCard label="Completed" value={data.summary.completed || 0} icon="check" tone="emerald" /></div><div className="workspace-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Order status</span><h3>Workflow distribution</h3></div></div><div className="bar-summary">{data.statuses.map((item) => <div className="bar-row" key={item.status}><span>{item.label}</span><div><i style={{ width: `${Math.max(8, item.total / max * 100)}%` }} /></div><strong>{item.total}</strong></div>)}</div></section><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Service value</span><h3>Top services</h3></div></div><div className="rank-list">{data.topServices.map((item, index) => <div key={item.service}><b>0{index + 1}</b><span>{item.service}</span><strong>{money(item.amount)}</strong></div>)}</div></section></div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Raw records</span><h3>{isExecutive ? 'Assigned order ledger' : 'Order ledger'}</h3></div></div><Table rows={data.orders || []} columns={[{ key: 'order_no', label: 'Order', render: (row) => <span className="table-primary">{row.order_no}</span> }, { key: 'client_id', label: 'Client', render: (row) => `#${row.client_id}` }, { key: 'payable_amount', label: 'Amount', render: (row) => money(row.payable_amount || row.fee_amount) }, { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }, { key: 'created_at', label: 'Created', render: (row) => dateLabel(row.created_at) }]} /></section></div>;
}

export function AdminNotificationsPage() {
  const [data, setData] = useState(null);
  useEffect(() => { api('/notifications?limit=100').then(setData).catch(() => setData({ items: [], unread_count: 0 })); }, []);
  if (!data) return <PageLoader />;
  async function readAll() { await api('/notifications/read-all', { method: 'POST' }); setData((current) => ({ ...current, unread_count: 0, items: current.items.map((item) => ({ ...item, is_read: true })) })); }
  return <div className="workspace-page"><PageIntro eyebrow="Activity center" title="Notifications" text="Keep track of order movement and operational updates. Enable push alerts from the notification bell to receive them while the app is in the background." actions={<button className="button light" onClick={readAll}>Mark all read</button>} /><div className="notification-center-card"><div className="notification-center-head"><span><strong>{data.unread_count}</strong> unread updates</span><span className="live-pill"><i /> Live updates</span></div>{data.items.length ? data.items.map((item) => <div className={`center-notification ${item.is_read ? '' : 'unread'}`} key={`${item.id}-${item.uid || ''}`}><span className={`notification-dot ${item.severity || 'info'}`} /><div><strong>{item.title}</strong><p>{item.message}</p><small>{item.time_ago} · {item.status_label || item.severity}</small></div></div>) : <EmptyState icon="bell" title="No notifications yet." />}</div></div>;
}

export function AdminAuditPage() {
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState('');
  useEffect(() => {
    const query = new URLSearchParams({ limit: '200' });
    if (search.trim()) query.set('search', search.trim());
    if (resourceType) query.set('resource_type', resourceType);
    setRows(null);
    api(`/admin/audit?${query.toString()}`).then((payload) => setRows(payload.audit || [])).catch(() => setRows([]));
  }, [search, resourceType]);
  if (!rows) return <PageLoader label="Loading audit history…" />;
  const resourceTypes = [...new Set(rows.map((row) => row.resource_type).filter(Boolean))].sort();
  return <div className="workspace-page"><PageIntro eyebrow="Security and governance" title="Audit history" text="Append-only records of sensitive actions across the TaxSaathi workspace." /><div className="filter-panel"><div className="search-field compact"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search actions, resources, or reasons…" /></div><select className="input compact-input" value={resourceType} onChange={(event) => setResourceType(event.target.value)}><option value="">All resources</option>{resourceTypes.map((item) => <option key={item} value={item}>{item}</option>)}</select><span className="result-count">{rows.length} events</span></div><section className="panel"><Table rows={rows} empty="No audit events match the current filters." columns={[{ key: 'action', label: 'Action', render: (row) => <strong className="table-primary">{row.action}</strong> }, { key: 'resource_type', label: 'Resource', render: (row) => `${row.resource_type}${row.resource_id ? ` #${row.resource_id}` : ''}` }, { key: 'actor_user_id', label: 'Actor', render: (row) => row.actor_user_id ? `User #${row.actor_user_id}${row.actor_role ? ` · ${row.actor_role}` : ''}` : 'System' }, { key: 'reason', label: 'Reason', render: (row) => row.reason || '—' }, { key: 'created_at', label: 'Time', render: (row) => dateLabel(row.created_at) }]} /></section></div>;
}

export function AdminContentPage() {
  const [settings, setSettings] = useState(null); const [message, setMessage] = useState('');
  useEffect(() => { api('/admin/settings').then((payload) => setSettings(payload.settings || [])).catch(() => setSettings([])); }, []);
  if (!settings) return <PageLoader />;
  async function save(setting) { try { await api(`/admin/settings/${encodeURIComponent(setting.setting_key)}`, { method: 'PATCH', body: { value: setting.setting_value } }); setMessage('Setting saved.'); } catch (error) { setMessage(error.message); } }
  return <div className="workspace-page"><PageIntro eyebrow="Website management" title="Content and settings" text="These values are backed by the migrated website_settings table and drive the public site." />{message && <div className="form-message success">{message}</div>}<div className="settings-grid">{settings.map((setting) => <div className="setting-card" key={setting.id || setting.setting_key}><label>{setting.setting_key.replaceAll('_', ' ')}</label><textarea rows={String(setting.setting_value || '').length > 120 ? 4 : 2} value={setting.setting_value || ''} onChange={(event) => setSettings((current) => current.map((item) => item.id === setting.id ? { ...item, setting_value: event.target.value } : item))} /><button className="button light small" onClick={() => save(setting)}>Save</button></div>)}</div></div>;
}

export function AdminPaymentSettingsPage() {
  const [payment, setPayment] = useState(null);
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState({ code: '', title: '', discount_type: 'percent', discount_value: 0, max_discount_amount: 0, min_order_amount: 0, usage_limit: 0, starts_at: '', expires_at: '', service_id: '' });
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { Promise.all([api('/admin/payment-settings'), api('/admin/coupons')]).then(([paymentPayload, couponPayload]) => { setPayment(paymentPayload.payment || {}); setCoupons(couponPayload.coupons || []); }).catch((error) => setMessage(error.message)); }, []);
  if (!payment) return <PageLoader />;
  async function savePayment(event) { event.preventDefault(); setSaving(true); try { const result = await api('/admin/payment-settings', { method: 'PATCH', body: payment }); setPayment((current) => ({ ...current, ...result.settings.reduce((all, row) => ({ ...all, [row.setting_key.replace('payment_', '')]: row.setting_value }), {}) })); setMessage('Payment details saved.'); } catch (error) { setMessage(error.message); } finally { setSaving(false); } }
  async function uploadQr(event) { const file = event.target.files?.[0]; if (!file) return; const body = new FormData(); body.append('file', file); try { const result = await api('/admin/payment-settings/qr', { method: 'POST', body }); setPayment((current) => ({ ...current, qr_code: result.payment_qr_code })); setMessage('Payment QR code updated.'); } catch (error) { setMessage(error.message); } finally { event.target.value = ''; } }
  async function createCoupon(event) { event.preventDefault(); try { const result = await api('/admin/coupons', { method: 'POST', body: form }); setCoupons((current) => [result.coupon, ...current]); setForm({ code: '', title: '', discount_type: 'percent', discount_value: 0, max_discount_amount: 0, min_order_amount: 0, usage_limit: 0, starts_at: '', expires_at: '', service_id: '' }); setMessage('Coupon created. It can be used once per client or partner account.'); } catch (error) { setMessage(error.message); } }
  async function toggleCoupon(coupon) { if (coupon.source !== 'coupons') { setMessage('Legacy partner coupons can still be used; edit them from the collection manager.'); return; } try { const result = await api(`/admin/coupons/${coupon.id}`, { method: 'PATCH', body: { is_active: coupon.is_active ? 0 : 1 } }); setCoupons((current) => current.map((item) => item.source === 'coupons' && item.id === coupon.id ? result.coupon : item)); } catch (error) { setMessage(error.message); } }
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const paymentField = (field, label, type = 'text') => <label className="payment-admin-field">{label}<input type={type} value={payment[field] || ''} onChange={(event) => setPayment((current) => ({ ...current, [field]: event.target.value }))} /></label>;
  return <div className="workspace-page"><PageIntro eyebrow="Finance controls" title="Coupons and payment details" text="Manage one-use coupons and the payment instructions shown to clients and partners." />{message && <div className="form-message success">{message}</div>}<div className="payment-admin-layout"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Payment page</span><h3>UPI and bank details</h3></div></div><form onSubmit={savePayment} className="payment-admin-form">{paymentField('upi_id', 'UPI ID')}{paymentField('account_name', 'Account name')}{paymentField('bank_name', 'Bank name')}{paymentField('account_number', 'Account number')}{paymentField('ifsc_code', 'IFSC code')}{paymentField('branch', 'Branch')}<label className="payment-admin-field payment-admin-wide">Instructions<textarea rows="3" value={payment.instructions || ''} onChange={(event) => setPayment((current) => ({ ...current, instructions: event.target.value }))} /></label><div className="payment-admin-qr-row"><div>{payment.qr_code ? <img className="payment-admin-qr" src={assetUrl(payment.qr_code)} alt="Current payment QR" /> : <div className="payment-admin-qr-empty">No QR uploaded</div>}</div><label className="button light small upload-button"><Icon name="upload" size={15} /> Upload QR code<input type="file" accept="image/*" onChange={uploadQr} /></label></div><button className="button dark" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save payment details'}</button></form></section><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Discount management</span><h3>Create coupon</h3></div></div><form className="payment-admin-form" onSubmit={createCoupon}><div className="payment-admin-grid">{['code', 'title'].map((field) => <label className="payment-admin-field" key={field}>{field === 'code' ? 'Coupon code' : 'Title'}<input required={field === 'code'} value={form[field]} onChange={(event) => setField(field, field === 'code' ? event.target.value.toUpperCase() : event.target.value)} placeholder={field === 'code' ? 'WELCOME10' : 'New customer offer'} /></label>)}<label className="payment-admin-field">Discount type<select value={form.discount_type} onChange={(event) => setField('discount_type', event.target.value)}><option value="percent">Percentage</option><option value="fixed">Fixed amount</option></select></label><label className="payment-admin-field">Discount value<input type="number" min="0" required value={form.discount_value} onChange={(event) => setField('discount_value', event.target.value)} /></label><label className="payment-admin-field">Minimum order<input type="number" min="0" value={form.min_order_amount} onChange={(event) => setField('min_order_amount', event.target.value)} /></label><label className="payment-admin-field">Max discount<input type="number" min="0" value={form.max_discount_amount} onChange={(event) => setField('max_discount_amount', event.target.value)} /></label><label className="payment-admin-field">Total uses (0 = unlimited)<input type="number" min="0" value={form.usage_limit} onChange={(event) => setField('usage_limit', event.target.value)} /></label><label className="payment-admin-field">Service ID (optional)<input type="number" min="0" value={form.service_id} onChange={(event) => setField('service_id', event.target.value)} placeholder="All services" /></label><label className="payment-admin-field">Starts at<input type="date" value={form.starts_at} onChange={(event) => setField('starts_at', event.target.value)} /></label><label className="payment-admin-field">Expires at<input type="date" value={form.expires_at} onChange={(event) => setField('expires_at', event.target.value)} /></label></div><button className="button dark" type="submit">Create coupon</button><small className="form-footnote">Every coupon is limited to one successful use per client or partner account.</small></form><div className="admin-coupon-list">{coupons.length ? coupons.map((coupon) => <div className="admin-coupon-row" key={`${coupon.source}-${coupon.id}`}><span><strong>{coupon.code}</strong><small>{coupon.discount_type === 'fixed' ? money(coupon.discount_value) : `${coupon.discount_value}%`} · {coupon.source === 'partner_coupons' ? 'Legacy partner coupon' : 'Shared coupon'}</small></span><button className="button light small" onClick={() => toggleCoupon(coupon)}>{coupon.source === 'coupons' ? (coupon.is_active ? 'Disable' : 'Enable') : 'Legacy'}</button></div>) : <EmptyState icon="tag" title="No coupons created yet." />}</div></section></div></div>;
}

export function AdminPartnersPage() {
  const navigate = useNavigate();
  const [partners, setPartners] = useState(null);
  useEffect(() => { api('/admin/partners').then((payload) => setPartners(payload.partners || [])).catch(() => setPartners([])); }, []);
  if (!partners) return <PageLoader />;
  const orderCount = partners.reduce((total, partner) => total + Number(partner.stats?.total_orders || 0), 0);
  const orderValue = partners.reduce((total, partner) => total + Number(partner.stats?.value || 0), 0);
  function openPartner(id) { navigate(`/admin/partners/${id}`); }
  function handleRowKey(event, id) { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openPartner(id); } }
  return <div className="workspace-page"><PageIntro eyebrow="Partner operations" title="Partners" text="Only users assigned the Partner role are shown. Select a partner to review their profile and orders." /><div className="stats-grid"><StatCard label="Partner users" value={partners.length} icon="users" tone="indigo" /><StatCard label="Partner orders" value={orderCount} icon="orders" tone="cyan" /><StatCard label="Order value" value={money(orderValue)} icon="revenue" tone="emerald" /></div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Directory</span><h3>Partner users</h3></div><span className="result-count">{partners.length} partner{partners.length === 1 ? '' : 's'}</span></div>{partners.length ? <div className="table-scroll"><table className="data-table partner-directory-table"><thead><tr><th>Partner</th><th>Role</th><th>Contact</th><th>Orders</th><th>Value</th><th>Status</th><th /></tr></thead><tbody>{partners.map((partner) => { const user = partner.user || {}; const profile = partner.profile || {}; const displayName = profile.firm_name || profile.legal_name || user.name || 'Partner'; return <tr key={partner.id} className="clickable-table-row" tabIndex="0" onClick={() => openPartner(partner.id)} onKeyDown={(event) => handleRowKey(event, partner.id)}><td><div className="table-person"><span className="avatar small">{displayName.slice(0, 1).toUpperCase()}</span><span><strong>{displayName}</strong><small>{user.name && user.name !== displayName ? user.name : `User #${user.id}`}</small></span></div></td><td><span className="role-pill">{user.role?.name || 'Partner'}</span></td><td><div><strong>{user.email || '—'}</strong><small>{user.phone || 'No phone number'}</small></div></td><td><strong>{partner.stats?.total_orders || 0}</strong></td><td><strong>{money(partner.stats?.value)}</strong></td><td><StatusBadge value={Number(user.is_active) ? 'active' : 'inactive'} /></td><td><Link className="icon-link" to={`/admin/partners/${partner.id}`} aria-label={`Open ${displayName}`}><Icon name="chevronRight" size={17} /></Link></td></tr>; })}</tbody></table></div> : <EmptyState icon="users" title="No users with a Partner role were found." text="Partner accounts will appear here after their role is assigned." />}</section></div>;
}

export function AdminPartnerDetailPage() {
  const { id } = useParams();
  const [partner, setPartner] = useState(null);
  useEffect(() => { api(`/admin/partners/${id}`).then((payload) => setPartner(payload.partner)).catch(() => setPartner(false)); }, [id]);
  if (partner === null) return <PageLoader label="Loading partner profile…" />;
  if (!partner) return <EmptyState title="Partner user not found." action={<Link className="button dark" to="/admin/partners">Back to partners</Link>} />;
  const user = partner.user || {};
  const profile = partner.profile || {};
  const displayName = profile.firm_name || profile.legal_name || user.name || 'Partner';
  const fields = [
    ['Firm name', profile.firm_name], ['Legal name', profile.legal_name], ['Business type', profile.business_type],
    ['GST number', profile.gst_number], ['PAN number', profile.pan_number], ['Address', profile.address],
    ['City', profile.city], ['State', profile.state_name], ['Pincode', profile.pincode], ['Website', profile.website],
    ['UPI ID', profile.upi_id], ['Bank name', profile.bank_name], ['Account holder', profile.account_holder_name],
    ['Account number', profile.account_number], ['IFSC code', profile.ifsc_code]
  ];
  return <div className="workspace-page"><div className="detail-back-row"><Link className="back-button" to="/admin/partners"><Icon name="chevronLeft" size={16} /> Back to partners</Link><span>Partner #{partner.id}</span></div><div className="profile-hero partner-profile-hero"><span className="profile-large-avatar">{displayName.slice(0, 1).toUpperCase()}</span><div><span className="eyebrow">Partner account</span><h2>{displayName}</h2><p>{user.email || 'No email'} · {user.role?.name || 'Partner'} · User #{user.id}</p></div><StatusBadge value={Number(user.is_active) ? 'active' : 'inactive'} /></div><div className="stats-grid report-stats"><StatCard label="Partner orders" value={partner.stats?.total_orders || 0} icon="orders" tone="indigo" /><StatCard label="Approved orders" value={partner.stats?.approved || 0} icon="check" tone="cyan" /><StatCard label="Paid orders" value={partner.stats?.paid || 0} icon="paid" tone="emerald" /><StatCard label="Order value" value={money(partner.stats?.value)} icon="revenue" tone="violet" /></div><div className="profile-grid partner-detail-grid"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Partner profile</span><h3>Business and payment details</h3></div><Icon name="briefcase" size={20} /></div>{partner.profile ? <div className="profile-fields">{fields.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value || '—'}</strong></div>)}</div> : <EmptyState icon="userCircle" title="No partner profile record found." text="The Partner user exists, but their business profile has not been completed." />}</section><section className="panel gradient-panel"><span className="eyebrow">User account</span><h3>{user.name || 'Partner user'}</h3><div className="profile-fields single"><div><small>Email</small><strong>{user.email || '—'}</strong></div><div><small>Phone</small><strong>{user.phone || '—'}</strong></div><div><small>Role</small><strong>{user.role?.name || 'Partner'}</strong></div><div><small>Account status</small><strong>{Number(user.is_active) ? 'Active' : 'Inactive'}</strong></div></div></section></div><section className="panel"><div className="panel-heading"><div><span className="eyebrow">Partner activity</span><h3>Orders</h3></div><span className="result-count">{partner.orders?.length || 0} records</span></div>{partner.orders?.length ? <Table rows={partner.orders} columns={[{ key: 'order_no', label: 'Order', render: (row) => <Link className="table-primary" to={row.source === 'orders' ? `/admin/orders/${row.id}` : `/partner/orders/${row.id}`}>{row.order_no || `#${row.id}`}</Link> }, { key: 'source', label: 'Type', render: (row) => row.source === 'orders' ? 'Accepted order' : 'Partner order' }, { key: 'service', label: 'Service', render: (row) => row.service?.title || `Service #${row.service_id}` }, { key: 'amount', label: 'Value', render: (row) => money(row.payable_amount || row.filing_fee || row.fee_amount) }, { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.order_status || row.status} /> }, { key: 'created_at', label: 'Created', render: (row) => dateLabel(row.created_at) }]} /> : <EmptyState icon="orders" title="No orders for this partner yet." text="Orders linked to this Partner account will appear here." />}</section></div>;
}

export function ExecutivePayoutsPage() {
  const { user } = useAuth();
  const isExecutive = user?.role?.slug === 'executive';
  const [rows, setRows] = useState(null);
  useEffect(() => { api('/executive/payouts?limit=100').then((payload) => setRows(payload.rows || [])).catch(() => setRows([])); }, []);
  if (!rows) return <PageLoader />;
  return <div className="workspace-page"><PageIntro eyebrow={isExecutive ? 'My finance' : 'Finance'} title={isExecutive ? 'My payouts' : 'Executive payouts'} text={isExecutive ? 'Only payout records assigned to your executive account are shown.' : 'Review the authorized executive payout ledger.'} /><Table rows={rows} empty="No executive payouts recorded." columns={[{ key: 'order_id', label: 'Order', render: (row) => `#${row.order_id}` }, { key: 'executive_user_id', label: 'Executive', render: (row) => `#${row.executive_user_id}` }, { key: 'amount', label: 'Amount', render: (row) => money(row.amount) }, { key: 'status', label: 'Status', render: (row) => <StatusBadge value={row.status} /> }, { key: 'created_at', label: 'Created', render: (row) => dateLabel(row.created_at) }]} /></div>;
}
