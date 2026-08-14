import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Login from './Login';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { 
  Building2, 
  Upload, 
  CheckCircle, 
  AlertTriangle, 
  FileText, 
  ShieldAlert, 
  X, 
  Download, 
  Loader2, 
  RefreshCw,
  LogOut,
  LayoutDashboard,
  Activity,
  Calendar,
  Users,
  Menu,
  ChevronLeft,
  Clock,
  BarChart3,
  FileSpreadsheet,
  Bell,
  User,
  CalendarPlus
} from 'lucide-react';
import './App.css';

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const API_BASE = 'http://localhost:5000/api';
const SERVER_URL = 'http://localhost:5000';

// Helper to check if vendor contract is active
const isContractExpired = (vendor) => {
  if (!vendor?.contractEndDate) return false;
  const endDate = new Date(vendor.contractEndDate);
  const now = new Date();
  return endDate < now;
};

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('user') || sessionStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [adminSubTab, setAdminSubTab] = useState('dashboard');
  const [vendorSubTab, setVendorSubTab] = useState('upload'); // 'upload', 'history', or 'profile'
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [vendors, setVendors] = useState([]);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [vendorProfileData, setVendorProfileData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  
  const [dashboardStats, setDashboardStats] = useState(null);
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Review comment state keyed by submission ID
  const [reviewComments, setReviewComments] = useState({});

  // Dedicated Renew Contract Modal States
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState(null);
  const [newContractEndDate, setNewContractEndDate] = useState('');
  const [renewing, setRenewing] = useState(false);

  // Notification Activity Log State & Loading
  const [notificationLogs, setNotificationLogs] = useState([]);
  const [notificationLoading, setNotificationLoading] = useState(false);

  // Profile Form & Password Reset States
  const [profileForm, setProfileForm] = useState({
    contactPersonName: '',
    contactPhone: '',
    companyDetails: ''
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [subForm, setSubForm] = useState({
    vendorId: '', reportType: 'FINANCIAL', notes: '', files: null
  });

  const [deadlineForm, setDeadlineForm] = useState({
    vendorId: '', reportType: 'FINANCIAL', dueDate: ''
  });

  const fetchVendorProfile = useCallback(async () => {
    if (currentUser?.role !== 'VENDOR' || !currentUser?.vendorId) return;
    try {
      const res = await axios.get(`${API_BASE}/vendors/${currentUser.vendorId}/details`);
      setVendorProfileData(res.data);
    } catch (err) {
      console.error('Failed to fetch vendor profile details:', err);
    }
  }, [currentUser]);

  // Populate profile form when vendor profile data loads
  useEffect(() => {
    if (currentUser?.role === 'VENDOR' && vendorProfileData) {
      setProfileForm({
        contactPersonName: vendorProfileData.contactPersonName || '',
        contactPhone: vendorProfileData.contactPhone || '',
        companyDetails: vendorProfileData.companyDetails || ''
      });
    }
  }, [currentUser, vendorProfileData]);

  // Dedicated Notification Activity Logs fetch function matching Vendor Directory pattern
  const fetchNotificationLogs = useCallback(async () => {
    if (currentUser?.role !== 'ADMIN') return;
    try {
      setNotificationLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/admin/notifications/logs', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotificationLogs(response.data);
    } catch (error) {
      console.error('Error fetching notification logs:', error);
      toast.error('Failed to refresh activity logs.');
    } finally {
      setNotificationLoading(false);
    }
  }, [currentUser]);

  const fetchMySubmissions = useCallback(async () => {
    if (currentUser?.role === 'VENDOR' && currentUser?.vendorId) {
      try {
        const res = await axios.get(`${API_BASE}/vendors/${currentUser.vendorId}/details`);
        setMySubmissions(res.data.submissions || []);
      } catch (err) {
        console.error('Failed to fetch vendor submissions:', err);
      }
    }
  }, [currentUser]);

  const calculateMetrics = useCallback((vendorData) => {
    const totalVendors = vendorData.length;
    if (totalVendors === 0) {
      setDashboardStats({
        metrics: {
          totalVendors: 0,
          submitted: { count: 0, percentage: 0 },
          late: { count: 0, percentage: 0 },
          missing: { count: 0, percentage: 0 }
        }
      });
      return;
    }

    let submittedCount = 0;
    let lateCount = 0;
    let missingCount = 0;
    const now = new Date();

    vendorData.forEach((v) => {
      const hasSubmissions = v.submissions && v.submissions.length > 0;
      const dueDate = v.deadlines?.[0] ? new Date(v.deadlines[0].dueDate) : null;
      const isOverdue = dueDate && dueDate < now;

      if (hasSubmissions) {
        submittedCount += 1;
        const hasLateSubmission = v.submissions.some((s) => s.submissionStatus === 'LATE');
        if (hasLateSubmission) lateCount += 1;
      } else if (isOverdue) {
        missingCount += 1;
      }
    });

    setDashboardStats({
      metrics: {
        totalVendors,
        submitted: {
          count: submittedCount,
          percentage: Math.round((submittedCount / totalVendors) * 100)
        },
        late: {
          count: lateCount,
          percentage: Math.round((lateCount / totalVendors) * 100)
        },
        missing: {
          count: missingCount,
          percentage: Math.round((missingCount / totalVendors) * 100)
        }
      }
    });
  }, []);

  const fetchVendors = useCallback(async () => {
    if (currentUser?.role !== 'ADMIN') return;

    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE}/vendors`);
      setVendors(res.data);
      calculateMetrics(res.data);
    } catch (err) {
      toast.error('Failed to connect to vendor database.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, calculateMetrics]);

  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === 'VENDOR') {
        if (currentUser.vendorId) {
          setSubForm((prev) => ({ ...prev, vendorId: currentUser.vendorId }));
        }
        fetchMySubmissions();
        fetchVendorProfile();
      } else {
        fetchVendors();
        fetchNotificationLogs();
      }
    }
  }, [currentUser, fetchVendors, fetchMySubmissions, fetchVendorProfile, fetchNotificationLogs]);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    setCurrentUser(null);
    toast.info('Logged out successfully.');
  };

  const openVendorDetails = async (vendorId) => {
    try {
      setModalLoading(true);
      const res = await axios.get(`${API_BASE}/vendors/${vendorId}/details`);
      setSelectedVendor(res.data);
    } catch (err) {
      toast.error('Failed to load vendor details.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleCommentChange = (submissionId, text) => {
    setReviewComments((prev) => ({
      ...prev,
      [submissionId]: text,
    }));
  };

  const handleReviewAction = async (submissionId, action, comment) => {
    try {
      await axios.patch(`${API_BASE}/admin/submissions/${submissionId}/review`, {
        status: action,
        reviewedByDept: 'Compliance Ops',
        reviewerUserId: currentUser?.id || 'usr_admin',
        reviewComments: comment || `Status updated to ${action}`,
      });
      toast.success(`Submission ${action.toLowerCase().replace(/_/g, ' ')}!`);
      
      setReviewComments((prev) => ({ ...prev, [submissionId]: '' }));

      if (selectedVendor) {
        openVendorDetails(selectedVendor.id);
      }
      fetchVendors();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to process review action.');
    }
  };

  // Dedicated Modal Contract Renewal Handler
  const handleRenewContract = async (e) => {
    e.preventDefault();
    if (!newContractEndDate) {
      toast.error('Please select a new contract end date.');
      return;
    }

    setRenewing(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.patch(
        `${API_BASE}/admin/vendors/${selectedVendorId}/renew-contract`,
        { newContractEndDate },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success(response.data?.message || 'Contract renewed successfully!');
      setRenewModalOpen(false);
      setNewContractEndDate('');
      fetchVendors(); // Refresh vendor list in UI
      if (selectedVendor && selectedVendor.id === selectedVendorId) {
        openVendorDetails(selectedVendorId);
      }
    } catch (error) {
      console.error('Error renewing contract:', error);
      toast.error(error.response?.data?.error || 'Failed to renew contract.');
    } finally {
      setRenewing(false);
    }
  };

  const triggerRenewModal = (vendorId) => {
    setSelectedVendorId(vendorId);
    setRenewModalOpen(true);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setUpdatingProfile(true);
    try {
      await axios.patch(`${API_BASE}/vendor/profile`, profileForm);
      toast.success('Profile details updated successfully!');
      fetchVendorProfile();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile.');
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match!');
      return;
    }

    setUpdatingPassword(true);
    try {
      await axios.patch(`${API_BASE}/vendor/change-password`, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      toast.success('Password updated successfully!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const exportCSVAnalytics = () => {
    if (!vendors || vendors.length === 0) {
      toast.warning('No vendor data available to export.');
      return;
    }

    const headers = ['Rank', 'Vendor Name', 'Contact Email', 'Total Submissions', 'Late Submissions', 'Compliance Score', 'Status'];
    
    const rows = vendors.map((v, index) => {
      const totalSubs = v.submissions?.length || 0;
      const lateSubs = v.submissions?.filter(s => s.submissionStatus === 'LATE').length || 0;
      const score = totalSubs > 0 ? Math.round(((totalSubs - lateSubs) / totalSubs) * 100) : 100;
      
      return [
        index + 1,
        `"${v.companyName}"`,
        `"${v.contactEmail}"`,
        totalSubs,
        lateSubs,
        `${score}%`,
        `"${v.complianceStatus}"`
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Vendor_Compliance_Audit_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('CSV Analytics Report downloaded!');
  };

  const exportPDFAnalytics = () => {
    if (!vendors || vendors.length === 0) {
      toast.warning('No vendor data available to export.');
      return;
    }

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.setTextColor(30, 58, 138);
    doc.text('Vendor Compliance & Performance Audit Report', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);
    doc.text(`Platform: Vendor Reporting & Compliance Management System`, 14, 34);

    const tableColumn = ['Rank', 'Vendor', 'Email', 'Submissions', 'Late', 'Compliance %', 'Status'];
    const tableRows = vendors.map((v, index) => {
      const totalSubs = v.submissions?.length || 0;
      const lateSubs = v.submissions?.filter(s => s.submissionStatus === 'LATE').length || 0;
      const score = totalSubs > 0 ? Math.round(((totalSubs - lateSubs) / totalSubs) * 100) : 100;

      return [
        `#${index + 1}`,
        v.companyName,
        v.contactEmail,
        totalSubs,
        lateSubs,
        `${score}%`,
        v.complianceStatus
      ];
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 42,
      theme: 'striped',
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 3 },
    });

    doc.save(`Vendor_Compliance_Audit_Report_${new Date().toISOString().split('T')[0]}.pdf`);
    toast.success('PDF Audit Report downloaded!');
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();

    if (currentUser?.role === 'VENDOR' && isContractExpired(currentUser)) {
      toast.error('Your contract period has expired. You cannot submit reports.');
      return;
    }

    const vendorIdToUse = subForm.vendorId || currentUser?.vendorId;

    if (!vendorIdToUse || !subForm.files) {
      toast.warning('Please select a vendor and attach a file.');
      return;
    }

    setSubmittingReport(true);
    const formData = new FormData();
    formData.append('vendorId', vendorIdToUse);
    formData.append('reportType', subForm.reportType);
    formData.append('notes', subForm.notes);
    Array.from(subForm.files).forEach((file) => {
      formData.append('files', file);
    });

    try {
      await axios.post(`${API_BASE}/submissions`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Report submitted successfully!');
      setSubForm({ vendorId: currentUser?.vendorId || '', reportType: 'FINANCIAL', notes: '', files: null });
      fetchMySubmissions();
      if (currentUser?.role === 'ADMIN') fetchVendors();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleCreateDeadline = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE}/admin/deadlines`, deadlineForm);
      toast.success('Deadline assigned successfully!');
      setDeadlineForm({ vendorId: '', reportType: 'FINANCIAL', dueDate: '' });
      fetchVendors();
    } catch (err) {
      toast.error('Failed to create deadline.');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'OK':
      case 'APPROVED':
      case 'COMPLIANT':
        return <span className="badge badge-ok"><CheckCircle size={14}/> {status}</span>;
      case 'WARNING':
      case 'PENDING_REVIEW':
      case 'RETURNED_FOR_CORRECTION':
      case 'REVISION_REQUESTED':
        return <span className="badge badge-warning"><AlertTriangle size={14}/> {status}</span>;
      case 'COMPLIANCE_ISSUE':
      case 'PENALTY_ESCALATED':
      case 'NON_COMPLIANT':
      case 'REJECTED':
        return <span className="badge badge-danger"><ShieldAlert size={14}/> {status}</span>;
      default:
        return <span className="badge">{status}</span>;
    }
  };

  if (!currentUser) return <Login onLoginSuccess={setCurrentUser} />;

  return (
    <div className="app-container">
      <ToastContainer position="top-right" autoClose={3000} theme="colored" />

      {/* TOP NAVBAR */}
      <header className="navbar">
        <div className="logo-section">
          <Building2 size={28} />
          <h2>Vendor Compliance Portal</h2>
        </div>
        <div className="tab-buttons">
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={16} /> Logout ({currentUser.email})
          </button>
        </div>
      </header>

      {/* ADMIN LAYOUT */}
      {currentUser.role === 'ADMIN' ? (
        <div className="admin-layout">
          <aside className={`sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
            <button 
              className="sidebar-toggle-btn" 
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
            </button>

            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setAdminSubTab('dashboard')}
            >
              <LayoutDashboard size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Management Dashboard</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'monitoring' ? 'active' : ''}`}
              onClick={() => setAdminSubTab('monitoring')}
            >
              <Activity size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Non-Compliance Live Feed</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'deadlines' ? 'active' : ''}`}
              onClick={() => setAdminSubTab('deadlines')}
            >
              <Calendar size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Assign Deadlines</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'vendors' ? 'active' : ''}`}
              onClick={() => setAdminSubTab('vendors')}
            >
              <Users size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Vendor Directory</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setAdminSubTab('analytics')}
            >
              <BarChart3 size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Reporting & Analytics</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${adminSubTab === 'notifications' ? 'active' : ''}`}
              onClick={() => { setAdminSubTab('notifications'); fetchNotificationLogs(); }}
            >
              <Bell size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Notification Activity Log</span>}
            </button>
          </aside>

          <main className="admin-main-content">
            {adminSubTab === 'dashboard' && (
              <div>
                <h2> Management Dashboard</h2>
                <p>The dashboard provides real-time visibility into vendor reporting performance</p>
                <br />
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Count</th>
                      <th>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Total Vendors</strong></td>
                      <td>{dashboardStats?.metrics?.totalVendors || 0}</td>
                      <td>—</td>
                    </tr>
                    <tr>
                      <td>Submitted</td>
                      <td>{dashboardStats?.metrics?.submitted?.count || 0}</td>
                      <td>{dashboardStats?.metrics?.submitted?.percentage || 0}%</td>
                    </tr>
                    <tr>
                      <td>Late</td>
                      <td>{dashboardStats?.metrics?.late?.count || 0}</td>
                      <td>{dashboardStats?.metrics?.late?.percentage || 0}%</td>
                    </tr>
                    <tr>
                      <td>Missing</td>
                      <td>{dashboardStats?.metrics?.missing?.count || 0}</td>
                      <td>{dashboardStats?.metrics?.missing?.percentage || 0}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {adminSubTab === 'monitoring' && (
              <div>
                <h2>Vendor Non-Compliance Monitoring</h2>
                <p>The system identifies and tracks non-compliant vendors through a live dashboard</p>
                <br />
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th>Status</th>
                      <th>Deadline</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map((v) => {
                      const isSubmitted = v.submissions && v.submissions.length > 0;
                      const dueDate = v.deadlines?.[0] ? new Date(v.deadlines[0].dueDate) : null;
                      const now = new Date();
                      const isOverdue = dueDate && dueDate < now && !isSubmitted;
                      const isLate = dueDate && dueDate < now && isSubmitted;

                      let statusText = 'Not Submitted';
                      let statusClass = 'status-pending';
                      let actionText = 'OK';

                      if (isSubmitted) {
                        statusText = 'Submitted';
                        statusClass = 'status-submitted';
                        actionText = 'OK';
                      } else if (isOverdue) {
                        statusText = 'missing';
                        statusClass = 'status-missing';
                        actionText = 'Penalty';
                      } else if (isLate) {
                        statusText = 'late';
                        statusClass = 'status-late';
                        actionText = 'warning';
                      }

                      return (
                        <tr key={v.id}>
                          <td><strong>{v.companyName}</strong></td>
                          <td>
                            <span className={`badge ${statusClass}`}>
                              {statusText}
                            </span>
                          </td>
                          <td>
                            {dueDate 
                              ? dueDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) 
                              : '15 Aug'}
                          </td>
                          <td>{actionText}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminSubTab === 'deadlines' && (
              <div className="card" style={{ maxWidth: '500px' }}>
                <h3>Deadline Management System</h3>
                <form onSubmit={handleCreateDeadline}>
                  <div style={{ marginBottom: '1rem' }}>
                    <label><strong>Select Vendor:</strong></label>
                    <select
                      required
                      value={deadlineForm.vendorId}
                      onChange={(e) => setDeadlineForm({ ...deadlineForm, vendorId: e.target.value })}
                    >
                      <option value="">-- Choose Vendor --</option>
                      {vendors
                        // Filter out vendors whose contract end date is in the past
                        .filter((vendor) => new Date(vendor.contractEndDate) > new Date())
                        .map((vendor) => (
                          <option key={vendor.id} value={vendor.id}>
                            {vendor.companyName} (Expires: {new Date(vendor.contractEndDate).toLocaleDateString()})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div style={{ marginBottom: '0.8rem' }}>
                    <label><strong>Report Type:</strong></label>
                    <select 
                      value={deadlineForm.reportType} 
                      onChange={(e) => setDeadlineForm({...deadlineForm, reportType: e.target.value})}
                    >
                      <option value="FINANCIAL">Financial Report</option>
                      <option value="OPERATIONAL">Operational Report</option>
                      <option value="AGREEMENT_COMPLIANCE">Agreement Compliance</option>
                    </select>
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <label><strong>Assign Due Date & Cut-off Time:</strong></label>
                    <input 
                      type="datetime-local" 
                      required
                      value={deadlineForm.dueDate}
                      onChange={(e) => setDeadlineForm({ ...deadlineForm, dueDate: e.target.value })}
                    />
                  </div>

                  <button type="submit" className="submit-btn highlight">Assign Deadline</button>
                </form>
              </div>
            )}

            {adminSubTab === 'vendors' && (
              <section className="dashboard-section">
                <div className="section-header">
                  <h3>Vendor Compliance Directory</h3>
                  <button className="refresh-btn" onClick={fetchVendors} disabled={loading}>
                    <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh Data
                  </button>
                </div>

                {loading ? (
                  <div className="loading-state">
                    <Loader2 size={32} className="spin" />
                    <p>Loading vendors database...</p>
                  </div>
                ) : vendors.length === 0 ? (
                  <div className="empty-state">
                    <p>No vendors registered yet.</p>
                  </div>
                ) : (
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Company</th>
                        <th>Contact</th>
                        <th>Frequency</th>
                        <th>Compliance Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vendors.map((v) => (
                        <tr key={v.id}>
                          <td><strong>{v.companyName}</strong></td>
                          <td>{v.contactPersonName} ({v.contactEmail})</td>
                          <td>{v.reportingFrequency}</td>
                          <td>{getStatusBadge(v.complianceStatus)}</td>
                          <td style={{ display: 'flex', gap: '0.5rem' }}>
                            <button 
                              className="action-btn"
                              onClick={() => openVendorDetails(v.id)}
                            >
                              View Details
                            </button>
                            <button 
                              className="action-btn"
                              style={{ backgroundColor: '#0284c7', color: '#fff' }}
                              onClick={() => triggerRenewModal(v.id)}
                            >
                              <CalendarPlus size={14} style={{ marginRight: '4px' }} /> Renew Contract
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            )}

{adminSubTab === 'analytics' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div>
                    <h2>Reporting & Analytics</h2>
                    <p style={{ color: '#64748b' }}>
                      Automated output for compliance audit summaries, rankings, and submission performance reports.
                    </p>
                  </div>

                  {/* EXPORT BUTTONS TOOLBAR */}
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button 
                      onClick={exportCSVAnalytics}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.6rem 1rem',
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '600'
                      }}
                    >
                      <FileSpreadsheet size={16} /> Export CSV
                    </button>

                    <button 
                      onClick={exportPDFAnalytics}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        padding: '0.6rem 1rem',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '600'
                      }}
                    >
                      <FileText size={16} /> Export Audit PDF
                    </button>
                  </div>
                </div>

                {/* PERFORMANCE & COMPLIANCE RANKINGS TABLE */}
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Vendor</th>
                      <th>Total Submissions</th>
                      <th>Late Submissions</th>
                      <th>Compliance Score</th>
                      <th>Overall Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.map((v, index) => {
                      const totalSubs = v.submissions?.length || 0;
                      const lateSubs = v.submissions?.filter(s => s.submissionStatus === 'LATE').length || 0;
                      
                      // CORRECTED COMPLIANCE SCORE LOGIC:
                      let score;
                      if (totalSubs > 0) {
                        score = Math.round(((totalSubs - lateSubs) / totalSubs) * 100);
                      } else {
                        // If 0 submissions, evaluate status: if issue exists, score is 0%, else 100%
                        const hasIssue = v.complianceStatus !== 'OK' && v.complianceStatus !== 'COMPLIANT';
                        score = hasIssue ? 0 : 100;
                      }

                      return (
                        <tr key={v.id}>
                          <td><strong>#{index + 1}</strong></td>
                          <td>{v.companyName}</td>
                          <td>{totalSubs}</td>
                          <td>{lateSubs}</td>
                          <td><strong>{score}%</strong></td>
                          <td>
                            <span className={`badge ${score >= 80 ? 'status-submitted' : 'status-late'}`}>
                              {v.complianceStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {adminSubTab === 'notifications' && (
              <section className="dashboard-section">
                <div className="section-header">
                  <div>
                    <h2>Automated Notification Activity Log</h2>
                    <p style={{ color: '#64748b' }}>Audit trail of all automated reminders, overdue alerts, and review decisions sent via system cron.</p>
                  </div>
                  
                  <button className="refresh-btn" onClick={fetchNotificationLogs} disabled={notificationLoading}>
                    <RefreshCw size={14} className={notificationLoading ? 'spin' : ''} /> Refresh Logs
                  </button>
                </div>

                <table className="spec-table">
                  <thead>
                    <tr>
                      <th>Sent Date & Time</th>
                      <th>Recipient Email</th>
                      <th>Notification Type</th>
                      <th>Subject</th>
                      <th>Delivery Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {notificationLoading ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>
                          <Loader2 size={24} className="spin" style={{ margin: '0 auto' }} />
                        </td>
                      </tr>
                    ) : notificationLogs.length === 0 ? (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                          No automated notification logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      notificationLogs.map((log) => (
                        <tr key={log.id}>
                          <td>{new Date(log.sentAt).toLocaleString()}</td>
                          <td><strong>{log.recipient}</strong></td>
                          <td>
                            <span className={`badge ${
                              log.type === 'OVERDUE_ALERT' ? 'status-notsubmitted' :
                              log.type === 'REMINDER' ? 'status-pending' : 'status-submitted'
                            }`}>
                              {log.type ? log.type.replace(/_/g, ' ') : 'GENERAL'}
                            </span>
                          </td>
                          <td>{log.subject}</td>
                          <td>
                            <span style={{ color: log.status === 'SENT' ? '#16a34a' : '#dc2626', fontWeight: '600' }}>
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}
          </main>
        </div>
      ) : (
        /* VENDOR PORTAL SIDEBAR LAYOUT */
        <div className="admin-layout">
          <aside className={`sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
            <button 
              className="sidebar-toggle-btn" 
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <ChevronLeft size={20} /> : <Menu size={20} />}
            </button>

            <button 
              className={`sidebar-nav-btn ${vendorSubTab === 'upload' ? 'active' : ''}`}
              onClick={() => setVendorSubTab('upload')}
            >
              <Upload size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Submit Report</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${vendorSubTab === 'history' ? 'active' : ''}`}
              onClick={() => setVendorSubTab('history')}
            >
              <Clock size={18} /> 
              {sidebarOpen && <span className="sidebar-text">My Submissions & Status</span>}
            </button>
            <button 
              className={`sidebar-nav-btn ${vendorSubTab === 'profile' ? 'active' : ''}`}
              onClick={() => setVendorSubTab('profile')}
            >
              <User size={18} /> 
              {sidebarOpen && <span className="sidebar-text">Profile Settings</span>}
            </button>
          </aside>

          <main className="admin-main-content">
            {vendorSubTab === 'upload' && (
              <div className="card" style={{ maxWidth: '600px', margin: '0 auto' }}>
                <h3><Upload size={20}/> Submit Compliance Report</h3>
                
                {isContractExpired(currentUser) ? (
                  <div style={{
                    padding: '1.5rem',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fca5a5',
                    borderRadius: '6px',
                    color: '#991b1b',
                    marginTop: '1rem',
                    textAlign: 'center'
                  }}>
                    <ShieldAlert size={36} style={{ marginBottom: '0.5rem' }} />
                    <h4>Contract Expired</h4>
                    <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
                      Your contract ended on <strong>{new Date(currentUser.contractEndDate).toLocaleDateString()}</strong>. 
                      New report submissions are currently disabled. Please reach out to your administrator to renew your agreement.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReport} style={{ marginTop: '1rem' }}>
                    <input 
                      type="text" 
                      disabled 
                      value={currentUser.companyName || 'Your Vendor Profile'} 
                    />

                    <select 
                      value={subForm.reportType}
                      onChange={(e) => setSubForm({...subForm, reportType: e.target.value})}
                    >
                      <option value="FINANCIAL">Financial Report</option>
                      <option value="OPERATIONAL">Operational Report</option>
                      <option value="AGREEMENT_COMPLIANCE">Agreement Compliance</option>
                    </select>

                    <textarea 
                      placeholder="Notes / Comments"
                      value={subForm.notes}
                      onChange={(e) => setSubForm({...subForm, notes: e.target.value})}
                    />

                    <input 
                      type="file" multiple required
                      onChange={(e) => setSubForm({...subForm, files: e.target.files})}
                    />

                    <button type="submit" className="submit-btn highlight" disabled={submittingReport}>
                      {submittingReport ? <Loader2 size={16} className="spin" /> : 'Upload & Submit Report'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {vendorSubTab === 'history' && (
              <div className="card" style={{ maxWidth: '800px', margin: '0 auto' }}>
                <h3><FileText size={20}/> My Report Status & Feedback</h3>
                <br />
                {mySubmissions.length === 0 ? (
                  <p className="no-data">No submitted reports yet.</p>
                ) : (
                  <div className="submissions-list">
                    {mySubmissions.map((sub) => (
                      <div key={sub.id} className="submission-card" style={{ border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '6px', marginBottom: '1rem' }}>
                        <div className="submission-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{sub.reportType} Report</strong>
                          {getStatusBadge(sub.approvalStatus)}
                        </div>
                        <small>{new Date(sub.submittedAt || sub.createdAt).toLocaleDateString()}</small>

                        {sub.notes && <p className="sub-notes" style={{ marginTop: '0.5rem' }}>"{sub.notes}"</p>}

                        {sub.approvalLogs && sub.approvalLogs.length > 0 && (
                          <div className="review-feedback" style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', background: '#f8fafc', borderRadius: '4px', borderLeft: '3px solid #0284c7' }}>
                            <small><strong>Latest Feedback:</strong> {sub.approvalLogs[0].comments}</small>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {vendorSubTab === 'profile' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* CARD 1: EDIT CONTACT & PROFILE DETAILS */}
                <div className="card">
                  <h3>Edit Contact Profile</h3>
                  <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
                    Update your company representative contact details and address information.
                  </p>

                  <form onSubmit={handleUpdateProfile}>
                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>Company Name:</strong></label>
                      <input 
                        type="text" 
                        value={vendorProfileData?.companyName || ''} 
                        disabled 
                        style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed' }}
                      />
                    </div>

                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>Contact Email:</strong></label>
                      <input 
                        type="email" 
                        value={vendorProfileData?.contactEmail || ''} 
                        disabled 
                        style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed' }}
                      />
                    </div>

                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>Contact Person Name:</strong></label>
                      <input 
                        type="text" 
                        required
                        value={profileForm.contactPersonName} 
                        onChange={(e) => setProfileForm({ ...profileForm, contactPersonName: e.target.value })}
                      />
                    </div>

                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>Contact Phone Number:</strong></label>
                      <input 
                        type="text" 
                        value={profileForm.contactPhone} 
                        onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })}
                      />
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <label><strong>Agreement Notes / Company Details:</strong></label>
                      <textarea 
                        rows="3"
                        value={profileForm.companyDetails} 
                        onChange={(e) => setProfileForm({ ...profileForm, companyDetails: e.target.value })}
                      />
                    </div>

                    <button type="submit" className="submit-btn highlight" disabled={updatingProfile}>
                      {updatingProfile ? 'Saving Details...' : 'Update Profile Info'}
                    </button>
                  </form>
                </div>

                {/* CARD 2: PASSWORD RESET */}
                <div className="card">
                  <h3>Security & Password Reset</h3>
                  <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
                    Change your account password to maintain portal access security.
                  </p>

                  <form onSubmit={handleChangePassword}>
                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>Current Password:</strong></label>
                      <input 
                        type="password" 
                        required
                        value={passwordForm.currentPassword} 
                        onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      />
                    </div>

                    <div style={{ marginBottom: '0.8rem' }}>
                      <label><strong>New Password:</strong></label>
                      <input 
                        type="password" 
                        required
                        value={passwordForm.newPassword} 
                        onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      />
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                      <label><strong>Confirm New Password:</strong></label>
                      <input 
                        type="password" 
                        required
                        value={passwordForm.confirmPassword} 
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      />
                    </div>

                    <button type="submit" className="submit-btn" style={{ backgroundColor: '#0f172a' }} disabled={updatingPassword}>
                      {updatingPassword ? 'Updating Password...' : 'Reset Password'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </main>
        </div>
      )}

      {/* VENDOR DETAILS MODAL */}
      {selectedVendor && (
        <div className="modal-overlay">
          <div className="modal-container">
            <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div className="modal-header-info" style={{ paddingBottom: '1rem', borderBottom: '1px solid #e2e8f0', marginBottom: '1rem', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h2>{selectedVendor.companyName}</h2>
                    <p><strong>Contact:</strong> {selectedVendor.contactPersonName} ({selectedVendor.contactEmail} • {selectedVendor.contactPhone || 'N/A'})</p>
                    <p>
                      <strong>Contract Period:</strong> {selectedVendor.contractStartDate ? new Date(selectedVendor.contractStartDate).toLocaleDateString() : 'N/A'} to{' '}
                      <span style={{ 
                        color: new Date(selectedVendor.contractEndDate) < new Date() ? '#dc2626' : '#16a34a',
                        fontWeight: 'bold' 
                      }}>
                        {selectedVendor.contractEndDate ? new Date(selectedVendor.contractEndDate).toLocaleDateString() : 'N/A'}
                        {selectedVendor.contractEndDate && new Date(selectedVendor.contractEndDate) < new Date() && ' (EXPIRED)'}
                      </span>
                    </p>
                    <p><strong>Agreement Terms:</strong> {selectedVendor.companyDetails || 'Standard Compliance Agreement'}</p>
                  </div>
                </div>
              </div>
              <button className="close-btn" onClick={() => setSelectedVendor(null)}><X size={20}/></button>
            </div>

            <div className="modal-body">
              <h4>Report Submissions History</h4>

              {modalLoading ? (
                <div className="loading-state">
                  <Loader2 size={24} className="spin" />
                  <p>Loading submission history...</p>
                </div>
              ) : !selectedVendor.submissions || selectedVendor.submissions.length === 0 ? (
                <p className="no-data">No submissions found for this vendor.</p>
              ) : (
                <div className="submissions-list">
                  {selectedVendor.submissions.map((sub) => (
                    <div className="submission-card" key={sub.id}>
                      <div className="submission-header">
                        <div>
                          <strong>{sub.reportType} Report</strong>
                          <span className="sub-date">{new Date(sub.submittedAt || sub.createdAt).toLocaleDateString()}</span>
                        </div>
                        {getStatusBadge(sub.approvalStatus || sub.submissionStatus)}
                      </div>

                      {sub.notes && <p className="sub-notes">"{sub.notes}"</p>}

                      {sub.attachments && sub.attachments.length > 0 && (
                        <div className="attachments-section">
                          <small>Attachments:</small>
                          {sub.attachments.map((file) => {
                            const fileNameOnly = file.filePath ? file.filePath.split('\\').pop().split('/').pop() : file.fileName;
                            const fileUrl = `${SERVER_URL}/uploads/${fileNameOnly}`;
                            return (
                              <a 
                                key={file.id} 
                                href={fileUrl} 
                                target="_blank" 
                                rel="noreferrer"
                                className="file-link"
                              >
                                <FileText size={14} /> {file.fileName} <Download size={12}/>
                              </a>
                            );
                          })}
                        </div>
                      )}

                      {currentUser.role === 'ADMIN' && (
                        <div className="review-section" style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px dashed #cbd5e1' }}>
                          <div className="review-comment-box" style={{ margin: '0.5rem 0 1rem 0' }}>
                            <label><strong>Review Comments / Feedback:</strong></label>
                            <textarea
                              placeholder="Enter feedback for vendor (e.g., Please re-upload signed contract)..."
                              value={reviewComments[sub.id] || ''}
                              onChange={(e) => handleCommentChange(sub.id, e.target.value)}
                              style={{ width: '100%', padding: '0.5rem', marginTop: '0.25rem', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                            />
                          </div>
                          
                          <div className="review-actions">
                            <button 
                              className="btn-approve" 
                              onClick={() => handleReviewAction(sub.id, 'APPROVED', reviewComments[sub.id])}
                            >
                              Approve
                            </button>
                            <button 
                              className="btn-return" 
                              onClick={() => handleReviewAction(sub.id, 'RETURNED_FOR_CORRECTION', reviewComments[sub.id])}
                            >
                              Return for Correction
                            </button>
                            <button 
                              className="btn-reject" 
                              onClick={() => handleReviewAction(sub.id, 'REJECTED', reviewComments[sub.id])}
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RENEW CONTRACT MODAL */}
      {renewModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h3>Extend / Renew Vendor Contract</h3>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
              Select a new expiration date to extend contract validity and restore compliance status.
            </p>

            <form onSubmit={handleRenewContract}>
              <div style={{ marginBottom: '1.25rem' }}>
                <label><strong>New Contract End Date:</strong></label>
                <input 
                  type="date" 
                  required
                  value={newContractEndDate}
                  onChange={(e) => setNewContractEndDate(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setRenewModalOpen(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="submit-btn highlight" 
                  disabled={renewing}
                >
                  {renewing ? 'Updating Date...' : 'Confirm Contract Extension'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}