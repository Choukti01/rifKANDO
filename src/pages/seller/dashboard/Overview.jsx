import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBagIcon, CurrencyDollarIcon, EyeIcon } from '@heroicons/react/24/outline';
import { getMyProducts } from '../../../services/api';
import api from '../../../services/api';
import useAuth from '../../../hooks/useAuth';
import toast from 'react-hot-toast';
import EmptyState from '../../../components/common/EmptyState';
import LoadingSkeleton from '../../../components/common/LoadingSkeleton';
import { useTranslation } from 'react-i18next';
import { FirstListingActions } from '../../../components/common/ListingLaunch';
import { sellerCodQueue } from '../../../utils/sellerCodQueue';

const Overview = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    actionOrders: 0,
    totalOrderValue: 0,
    totalViews: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState([]);
  const [hasPublishedListing, setHasPublishedListing] = useState(null);

  useEffect(() => {
    let isCurrent = true;

    const loadDashboardData = async () => {
      try {
        // Courses, services, and digital products are intentionally parked in
        // launch mode. Do not request their disabled APIs from the seller
        // overview or the browser will receive avoidable 503 responses.
        const [productsRes, foodRes, ordersRes] = await Promise.all([
          getMyProducts().catch(() => null),
          getMyProducts({ section: 'mida' }).catch(() => null),
          api.get('/seller/orders').catch(() => ({ data: { orders: [] } }))
        ]);

        if (!isCurrent) return;

        const products = productsRes?.data?.products || [];
        const food = foodRes?.data?.products || [];
        const foundPublished = [...products, ...food].some(item => item.status === 'published');
        setHasPublishedListing(foundPublished ? true : productsRes && foodRes ? false : null);
        const orders = ordersRes.data.orders || [];
        const totalOrderValue = orders
          .filter((order) => !['cancelled', 'refused', 'returned'].includes(order.fulfillment_status || order.status))
          .reduce((sum, order) => sum + Number(order.seller_amount ?? order.seller_total ?? order.total ?? 0), 0);
        const totalViews = products
          .reduce((sum, item) => sum + (item.views || 0), 0);

        setStats({
          totalProducts: products.length,
          totalOrders: orders.length,
          actionOrders: sellerCodQueue(orders).filter(entry => entry.group === 'action').length,
          totalOrderValue,
          totalViews
        });
        setRecentOrders(orders.slice(0, 5));
      } catch (error) {
        if (isCurrent) {
          console.error('Failed to fetch dashboard data:', error);
          toast.error(t('sellerOverview.loadFailed'));
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    void loadDashboardData();

    return () => {
      isCurrent = false;
    };
  }, [t]);

  const getStatusColor = (status) => {
    const colors = {
      delivered: '#10b981',
      shipped: '#3b82f6',
      processing: '#f59e0b',
      pending: '#f59e0b',
      pending_confirmation: '#f59e0b',
      confirmed: '#168dd9',
      refused: '#ef4444',
      returned: '#ef4444',
      cancelled: '#ef4444'
    };
    return colors[status] || '#6b7280';
  };

  const getStatusText = (status) => {
    return status ? t(`sellerCod.statuses.${status}`, { defaultValue: status }) : t('sellerOverview.pending');
  };

  if (loading) {
    return <LoadingSkeleton variant="list" count={4} label={t('sellerOverview.loading')} />;
  }

  const mainStats = [
    { label: t('sellerOverview.products'), value: stats.totalProducts, icon: ShoppingBagIcon, color: '#0877bf' },
  ];

  const overviewStats = [
    { label: t('sellerOverview.orderValue'), value: `${Number(stats.totalOrderValue || 0).toLocaleString(i18n.language)} MAD`, icon: CurrencyDollarIcon, color: '#0877bf' },
    { label: t('sellerOverview.orders'), value: stats.totalOrders, icon: ShoppingBagIcon, color: '#0877bf' },
    { label: t('sellerOverview.views'), value: Number(stats.totalViews || 0).toLocaleString(i18n.language), icon: EyeIcon, color: '#0877bf' },
  ];
  const canCreateProduct = user?.sellerType === 'product' || !user?.sellerType;
  const listingPath = canCreateProduct ? '/seller/dashboard/products' : '/seller/dashboard/food-market';
  const checklist = [
    { label: t('sellerOverview.profile'), done: Boolean(user?.name && user?.phone && user?.city), to: '/seller/dashboard/settings' },
    { label: t('sellerOverview.firstListing'), done: hasPublishedListing === true, to: listingPath + (hasPublishedListing === false ? '/add' : '') },
  ];
  const completedSteps = checklist.filter((step) => step.done).length;

  return (
    <div className="seller-overview-page">
      {/* Welcome Section */}
      <div className="welcome-section">
        <h2>{t('sellerOverview.welcome', { name: user?.name?.split(' ')[0] || t('buyer.seller') })}</h2>
        <p>{hasPublishedListing === false ? t('sellerOverview.emptyLead') : t('sellerOverview.activeLead')}</p>
        {hasPublishedListing === false ? <FirstListingActions canCreateProduct={canCreateProduct} /> :
          <Link to={listingPath} className="seller-primary-action">{t('sellerOverview.manage')}</Link>}
        {stats.actionOrders > 0 && <div><Link to="/seller/dashboard/orders?view=action" className="seller-primary-action">
          {t('sellerCodQueue.action')} <bdi>({stats.actionOrders.toLocaleString(i18n.language)})</bdi>
        </Link></div>}
      </div>

      {completedSteps < checklist.length && (
        <section className="seller-checklist" aria-labelledby="seller-checklist-title">
          <div>
            <p className="seller-checklist-eyebrow">{t('sellerOverview.gettingStarted', { done: completedSteps, total: checklist.length })}</p>
            <h3 id="seller-checklist-title">{t('sellerOverview.setup')}</h3>
            <p>{t('sellerOverview.setupLead')}</p>
          </div>
          <div className="seller-checklist-steps">
            {checklist.map((step) => (
              <Link to={step.to} key={step.label} className={`seller-checklist-step ${step.done ? 'is-complete' : ''}`}>
                <span aria-hidden="true">{step.done ? '✓' : '○'}</span>{step.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Main Stats by Seller Type */}
      {mainStats.length > 0 && (
        <div className="stats-grid">
          {mainStats.map(stat => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="stat-card">
                <div className="stat-header">
                  <div className="stat-icon" style={{ background: `${stat.color}20`, color: stat.color }}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-label">{stat.label}</div>
              </div>
            );
          })}
        </div>
      )}

      {/* Overview Stats */}
      <div className="stats-grid">
        {overviewStats.map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="stat-card">
              <div className="stat-header">
                <div className="stat-icon" style={{ background: `${stat.color}20`, color: stat.color }}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Orders */}
      <div className="recent-orders-card">
        <div className="card-header">
          <h3>{t('sellerOverview.recentSales')}</h3>
          <Link to="/seller/dashboard/orders" className="view-all">{t('sellerOverview.viewAll')}</Link>
        </div>
        {recentOrders.length === 0 ? (
          <EmptyState title={t('sellerOverview.noSales')} description={t('sellerOverview.noSalesLead')} />
        ) : (
          <div className="orders-table">
            <table>
              <thead>
                <tr>
                  <th>{t('sellerOverview.columns.id')}</th>
                  <th>{t('sellerOverview.columns.customer')}</th>
                  <th>{t('sellerOverview.columns.amount')}</th>
                  <th>{t('sellerOverview.columns.status')}</th>
                  <th>{t('sellerOverview.columns.date')}</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map(order => (
                  <tr key={order.fulfillment_id || order.id}>
                    <td>{order.order_number}</td>
                    <td>{order.buyer_name || order.customer_name || t('sellerOverview.customer')}</td>
                    <td>{Number(order.seller_amount ?? order.seller_total ?? order.total ?? 0).toLocaleString(i18n.language)} MAD</td>
                    <td>
                      <span className="status-badge" style={{ background: `${getStatusColor(order.fulfillment_status || order.status)}20`, color: getStatusColor(order.fulfillment_status || order.status) }}>
                        {getStatusText(order.fulfillment_status || order.status)}
                      </span>
                    </td>
                    <td>{new Date(order.created_at).toLocaleDateString(i18n.language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        .welcome-section {
          margin-bottom: 2rem;
        }
        .welcome-section h2 {
          font-size: 1.5rem;
          margin-bottom: 0.5rem;
        }
        .welcome-section p {
          color: #6b7280;
        }
        .seller-primary-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 44px;
          margin-top: 1rem;
          padding: 0.65rem 1rem;
          border-radius: 0.65rem;
          background: #1a1a1a;
          color: white;
          font-size: 0.875rem;
          font-weight: 700;
          text-decoration: none;
        }
        .seller-primary-action:hover { background: #333; }
        .seller-primary-action:focus-visible, .seller-checklist-step:focus-visible, .view-all:focus-visible { outline: 3px solid rgba(135, 206, 235, 0.6); outline-offset: 3px; }
        .seller-checklist {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(320px, 1.2fr);
          gap: 1.5rem;
          margin-bottom: 2rem;
          padding: 1.5rem;
          border: 1px solid #e5e7eb;
          border-radius: 1rem;
          background: linear-gradient(135deg, #ffffff, #f0f9ff);
        }
        .seller-checklist-eyebrow { margin-bottom: .25rem; color: #0369a1; font-size: .75rem; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
        .seller-checklist h3 { margin-bottom: .5rem; font-size: 1.125rem; }
        .seller-checklist p:last-child { margin-bottom: 0; }
        .seller-checklist-steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; align-content: center; }
        .seller-checklist-step { display: flex; gap: .5rem; align-items: center; padding: .75rem; border: 1px solid #e5e7eb; border-radius: .75rem; background: #fff; color: #374151; font-size: .875rem; transition: transform 150ms ease, border-color 150ms ease; }
        .seller-checklist-step:hover { transform: translateY(-1px); border-color: #87CEEB; }
        .seller-checklist-step span { color: #6b7280; font-weight: 700; }
        .seller-checklist-step.is-complete span { color: #059669; }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }
        @media (max-width: 768px) { .seller-checklist { grid-template-columns: 1fr; } .seller-checklist-steps { grid-template-columns: 1fr; } }
        .stat-card {
          background: white;
          border-radius: 1rem;
          padding: 1.25rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .stat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.75rem;
        }
        .stat-icon {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 0.75rem;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .stat-value {
          font-size: 1.75rem;
          font-weight: bold;
          margin-bottom: 0.25rem;
        }
        .stat-label {
          font-size: 0.875rem;
          color: #6b7280;
        }
        .recent-orders-card {
          background: white;
          border-radius: 1rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
          overflow: hidden;
        }
        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.25rem;
          border-bottom: 1px solid #e5e7eb;
        }
        .card-header h3 {
          font-size: 1rem;
          font-weight: 600;
          margin: 0;
        }
        .view-all {
          font-size: 0.875rem;
          color: #87CEEB;
          text-decoration: none;
        }
        .empty-orders {
          text-align: center;
          padding: 2rem;
          color: #6b7280;
        }
        .orders-table {
          overflow-x: auto;
        }
        .orders-table table {
          width: 100%;
          border-collapse: collapse;
        }
        .orders-table th,
        .orders-table td {
          padding: 0.875rem 1.25rem;
          text-align: start;
          border-bottom: 1px solid #e5e7eb;
        }
        .orders-table th {
          font-weight: 600;
          font-size: 0.75rem;
          text-transform: uppercase;
          color: #6b7280;
        }
        .status-badge {
          display: inline-block;
          padding: 0.25rem 0.5rem;
          border-radius: 9999px;
          font-size: 0.7rem;
          font-weight: 500;
        }
      `}</style>
      <style>{`
        .seller-overview-page .welcome-section {
          position: relative;
          overflow: hidden;
          margin-bottom: 1.15rem;
          padding: clamp(1.25rem, 3vw, 2rem);
          border: 1px solid rgba(8, 119, 191, 0.14);
          border-radius: 1.25rem;
          background: linear-gradient(125deg, #ffffff 0%, #eff9ff 60%, #dff3ff 100%);
          box-shadow: 0 13px 34px rgba(7, 27, 53, 0.055);
        }

        .seller-overview-page .welcome-section::after {
          content: '';
          position: absolute;
          width: 13rem;
          height: 13rem;
          inset-inline-end: -5rem;
          top: -7rem;
          border-radius: 50%;
          background: rgba(99, 184, 243, 0.2);
          pointer-events: none;
        }

        .seller-overview-page .welcome-section h2 {
          position: relative;
          z-index: 1;
          margin: 0 0 0.45rem;
          color: #071b35;
          font-size: clamp(1.35rem, 2.6vw, 1.85rem);
          font-weight: 850;
          letter-spacing: -0.04em;
        }

        .seller-overview-page .welcome-section p {
          position: relative;
          z-index: 1;
          max-width: 42rem;
          margin: 0;
          color: #52677e;
          font-weight: 550;
        }

        .seller-overview-page .seller-primary-action {
          position: relative;
          z-index: 1;
          min-height: 2.75rem;
          border-radius: 0.8rem;
          background: linear-gradient(135deg, #0877bf, #0665a6);
          box-shadow: 0 9px 18px rgba(8, 119, 191, 0.22);
          transition: transform 160ms ease, box-shadow 160ms ease;
        }

        .seller-overview-page .seller-primary-action:hover {
          background: linear-gradient(135deg, #0877bf, #0665a6);
          color: #fff;
          transform: translateY(-1px);
          box-shadow: 0 12px 24px rgba(8, 119, 191, 0.28);
        }

        .seller-overview-page .seller-checklist {
          gap: clamp(1rem, 2vw, 1.5rem);
          margin-bottom: 1.15rem;
          padding: clamp(1rem, 2vw, 1.4rem);
          border-color: rgba(8, 119, 191, 0.12);
          background: rgba(255, 255, 255, 0.82);
          box-shadow: 0 10px 28px rgba(7, 27, 53, 0.04);
        }

        .seller-overview-page .seller-checklist-eyebrow,
        .seller-overview-page .view-all {
          color: #0877bf;
        }

        .seller-overview-page .seller-checklist h3,
        .seller-overview-page .card-header h3,
        .seller-overview-page .stat-value {
          color: #071b35;
          font-weight: 850;
        }

        .seller-overview-page .seller-checklist-step {
          border-color: rgba(8, 119, 191, 0.11);
          color: #344b64;
          font-weight: 650;
        }

        .seller-overview-page .seller-checklist-step:hover {
          border-color: rgba(8, 119, 191, 0.35);
          background: #f1f9fe;
        }

        .seller-overview-page .stats-grid {
          gap: 1rem;
          margin-bottom: 1rem;
        }

        .seller-overview-page .stat-card {
          min-height: 9.6rem;
          padding: 1.15rem;
          border: 1px solid rgba(8, 119, 191, 0.1);
          box-shadow: 0 10px 28px rgba(7, 27, 53, 0.045);
          transition: transform 160ms ease, box-shadow 160ms ease;
        }

        .seller-overview-page .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 15px 30px rgba(7, 27, 53, 0.08);
        }

        .seller-overview-page .stat-icon {
          border: 1px solid rgba(8, 119, 191, 0.1);
        }

        .seller-overview-page .stat-label {
          color: #64748b;
          font-weight: 650;
        }

        .seller-overview-page .recent-orders-card {
          border: 1px solid rgba(8, 119, 191, 0.1);
          box-shadow: 0 10px 28px rgba(7, 27, 53, 0.045);
        }

        .seller-overview-page .card-header {
          padding: 1.1rem 1.2rem;
          border-bottom-color: rgba(8, 119, 191, 0.1);
        }

        .seller-overview-page .orders-table th,
        .seller-overview-page .orders-table td {
          padding: 0.9rem 1.15rem;
          border-bottom-color: rgba(8, 119, 191, 0.08);
        }

        .seller-overview-page .orders-table tbody tr:hover {
          background: #f7fbfe;
        }

        @media (max-width: 560px) {
          .seller-overview-page .welcome-section {
            border-radius: 1rem;
          }

          .seller-overview-page .stats-grid {
            grid-template-columns: 1fr;
          }

          .seller-overview-page .stat-card {
            min-height: auto;
          }

          .seller-overview-page .recent-orders-card {
            border-radius: 1rem;
          }
        }
      `}</style>
    </div>
  );
};

export default Overview;
