import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from '../components/Icons';
import { EmptyState, PageIntro, PageLoader, StatCard, StatusBadge, Table } from '../components/Ui';
import { dateLabel, money } from '../lib/format';

export default function AdminClientDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`/workflow/clients/${id}`)
      .then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(reason.message || 'Could not load this client.'); });
    return () => { active = false; };
  }, [id]);

  if (!data && !error) return <PageLoader label="Loading client details…" />;

  if (error || !data?.client) {
    return <div className="workspace-page">
      <PageIntro eyebrow="Client management" title="Client details" actions={<Link className="button light" to="/admin/clients"><Icon name="chevronLeft" size={15} />Back to clients</Link>} />
      <EmptyState title="Could not load this client." text={error || 'The client record was not found.'} action={<Link className="button dark" to="/admin/clients">Back to clients</Link>} />
    </div>;
  }

  const client = data.client;
  const orders = data.orders || [];
  const orderValue = orders.reduce((sum, order) => sum + Number(order.amount || 0), 0);
  const pendingPayments = orders.filter((order) => !['paid', 'approved', 'verified'].includes(String(order.payment_status || '').toLowerCase())).length;
  const displayName = client.company_name || client.name || 'Client';

  const orderColumns = useMemo(() => [
    { key: 'order_no', label: 'Order', render: (order) => <Link className="table-primary" to={`/admin/orders/${order.id}`}>{order.order_no || `#${order.id}`}</Link> },
    { key: 'service', label: 'Service', render: (order) => order.service || 'Tax service' },
    { key: 'status', label: 'Status', render: (order) => <StatusBadge value={order.status || 'submitted'} /> },
    { key: 'payment_status', label: 'Payment', render: (order) => <StatusBadge value={order.payment_status || 'pending'} /> },
    { key: 'amount', label: 'Amount', render: (order) => money(order.amount) },
    { key: 'created_at', label: 'Created', render: (order) => dateLabel(order.created_at) }
  ], []);

  return <div className="workspace-page">
    <PageIntro eyebrow="Client management" title={displayName} text="Client profile and service order history."
      actions={<Link className="button light" to="/admin/clients"><Icon name="chevronLeft" size={15} />Back to clients</Link>} />
    <div className="profile-hero panel">
      <div><span className="eyebrow">{client.client_type === 'corporate' ? 'Corporate client' : 'Individual client'}</span><h3>{client.name || displayName}</h3><p>{client.company_name || client.email || 'Client account'}</p></div>
      <span className="role-pill">{client.client_type || 'individual'}</span>
    </div>
    <div className="stats-grid report-stats">
      <StatCard label="Service orders" value={orders.length} icon="orders" tone="indigo" />
      <StatCard label="Payments pending" value={pendingPayments} icon="wallet" tone="amber" />
      <StatCard label="Order value" value={money(orderValue)} icon="revenue" tone="emerald" />
    </div>
    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">Client profile</span><h3>Contact and account details</h3></div><Icon name="userCircle" size={20} /></div>
      <div className="profile-fields">
        <div><small>Client name</small><strong>{client.name || '—'}</strong></div>
        <div><small>Company</small><strong>{client.company_name || '—'}</strong></div>
        <div><small>Contact person</small><strong>{client.contact_person || '—'}</strong></div>
        <div><small>Email</small><strong>{client.email || '—'}</strong></div>
        <div><small>Phone</small><strong>{client.phone || '—'}</strong></div>
        <div><small>Client type</small><strong>{client.client_type || 'individual'}</strong></div>
        <div><small>Partner account</small><strong>{client.partner_id ? `Partner #${client.partner_id}` : 'Direct client'}</strong></div>
        <div><small>Added</small><strong>{dateLabel(client.created_at)}</strong></div>
      </div>
    </section>
    <section className="panel">
      <div className="panel-heading"><div><span className="eyebrow">Work history</span><h3>Service orders</h3></div><span className="result-count">{orders.length} records</span></div>
      {orders.length ? <Table rows={orders} columns={orderColumns} empty="No service orders for this client." /> : <EmptyState icon="orders" title="No service orders yet." text="Orders associated with this client will appear here." />}
    </section>
  </div>;
}
