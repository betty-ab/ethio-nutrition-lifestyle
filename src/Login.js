import React, { useState } from 'react';
import axios from 'axios';
import { 
  Building2, 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  Loader2, 
  User, 
  Phone
} from 'lucide-react';
import { toast } from 'react-toastify';
import './App.css';

const API_BASE = 'http://localhost:5000/api';

export default function Login({ onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  // Login Form State
  const [loginData, setLoginData] = useState({
    email: '',
    password: ''
  });

  // Full Vendor Registration Form State
  const [signUpData, setSignUpData] = useState({
    companyName: '',
    companyDetails: '',
    contactPersonName: '',
    contactEmail: '',
    contactPhone: '',
    password: '',
    agreementDetails: '',
    contractStartDate: '',
    contractEndDate: '',
    reportingFrequency: 'WEEKLY',
    requiredReportTypes: ['FINANCIAL', 'OPERATIONAL', 'AGREEMENT_COMPLIANCE']
  });

  // Toggle Report Type Checkboxes
  const handleReportTypeChange = (type) => {
    setSignUpData((prev) => {
      const exists = prev.requiredReportTypes.includes(type);
      return {
        ...prev,
        requiredReportTypes: exists
          ? prev.requiredReportTypes.filter((t) => t !== type)
          : [...prev.requiredReportTypes, type]
      };
    });
  };

  // Handle Login
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE}/auth/login`, loginData);
      
      if (rememberMe) {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      } else {
        sessionStorage.setItem('token', res.data.token);
        sessionStorage.setItem('user', JSON.stringify(res.data.user));
      }

      toast.success(`Welcome back! Signed in as ${res.data.user.role}`);
      onLoginSuccess(res.data.user);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Vendor Registration & Account Creation
  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Create Vendor Record and User Account in Backend
      await axios.post(`${API_BASE}/auth/vendor-signup`, signUpData);

      toast.success('Registration successful! Please sign in with your credentials.');
      setIsSignUp(false); // Switch to login mode
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className={`login-card ${isSignUp ? 'wide-card' : ''}`}>
        <div className="login-header">
          <Building2 size={36} color="#0284c7" />
          <h2>{isSignUp ? 'Vendor Registration' : 'Vendor Portal Login'}</h2>
          <p>{isSignUp ? 'Create your vendor account & profile' : 'Sign in to access compliance reporting'}</p>
        </div>

        {/* Tab Selector */}
        <div className="auth-tabs">
          <button 
            className={`auth-tab ${!isSignUp ? 'active' : ''}`}
            onClick={() => setIsSignUp(false)}
          >
            Sign In
          </button>
          <button 
            className={`auth-tab ${isSignUp ? 'active' : ''}`}
            onClick={() => setIsSignUp(true)}
          >
            New Vendor Sign Up
          </button>
        </div>

        {!isSignUp ? (
          /* LOGIN FORM */
          <form onSubmit={handleLoginSubmit} className="login-form">
            <div className="input-group">
              <Mail size={18} className="input-icon" />
              <input 
                type="email" 
                placeholder="Email Address" 
                required 
                value={loginData.email}
                onChange={(e) => setLoginData({...loginData, email: e.target.value})}
              />
            </div>

            <div className="input-group">
              <Lock size={18} className="input-icon" />
              <input 
                type={showPassword ? 'text' : 'password'} 
                placeholder="Password" 
                required 
                value={loginData.password}
                onChange={(e) => setLoginData({...loginData, password: e.target.value})}
              />
              <button 
                type="button" 
                className="eye-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
              </button>
            </div>

            <div className="form-options">
              <label className="checkbox-label">
                <input 
                  type="checkbox" 
                  checked={rememberMe} 
                  onChange={(e) => setRememberMe(e.target.checked)} 
                />
                Remember me
              </label>
              <a href="#forgot" className="forgot-link" onClick={() => toast.info('Contact system administrator for password reset.')}>
                Forgot password?
              </a>
            </div>

            <button type="submit" className="login-btn" disabled={loading}>
              {loading ? <Loader2 size={18} className="spin" /> : 'Sign In'}
            </button>
          </form>
        ) : (
          /* VENDOR SIGNUP FORM (Matches PDF Specifications) */
          <form onSubmit={handleSignUpSubmit} className="signup-grid-form">
            <div className="form-section-title">Company & Contact Details</div>
            
            <div className="input-group">
              <Building2 size={18} className="input-icon" />
              <input 
                type="text" placeholder=" Company Name" required 
                value={signUpData.companyName}
                onChange={(e) => setSignUpData({...signUpData, companyName: e.target.value})}
              />
            </div>

            <div className="input-group">
              <User size={18} className="input-icon" />
              <input 
                type="text" placeholder="Full name" required 
                value={signUpData.contactPersonName}
                onChange={(e) => setSignUpData({...signUpData, contactPersonName: e.target.value})}
              />
            </div>

            <div className="input-group">
              <Mail size={18} className="input-icon" />
              <input 
                type="email" placeholder=" Email" required 
                value={signUpData.contactEmail}
                onChange={(e) => setSignUpData({...signUpData, contactEmail: e.target.value})}
              />
            </div>

            <div className="input-group">
              <Phone size={18} className="input-icon" />
              <input 
                type="text" placeholder="Phone number" required 
                value={signUpData.contactPhone}
                onChange={(e) => setSignUpData({...signUpData, contactPhone: e.target.value})}
              />
            </div>

            <div className="input-group">
              <Lock size={18} className="input-icon" />
              <input 
                type={showPassword ? 'text' : 'password'} 
                placeholder="Account Password" required 
                value={signUpData.password}
                onChange={(e) => setSignUpData({...signUpData, password: e.target.value})}
              />
              <button 
                type="button" 
                className="eye-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
              </button>
            </div>

            <div className="form-section-title">Agreement & Compliance Settings</div>

            <textarea 
              placeholder=" Agreement Details"
              rows={2}
              value={signUpData.companyDetails}
              onChange={(e) => setSignUpData({...signUpData, companyDetails: e.target.value})}
            />

            <div className="form-row">
              <div className="field-group">
                <small>Contract Start Date</small>
                <input 
                  type="date" required 
                  value={signUpData.contractStartDate}
                  onChange={(e) => setSignUpData({...signUpData, contractStartDate: e.target.value})}
                />
              </div>

              <div className="field-group">
                <small>Contract End Date</small>
                <input 
                  type="date" required 
                  value={signUpData.contractEndDate}
                  onChange={(e) => setSignUpData({...signUpData, contractEndDate: e.target.value})}
                />
              </div>
            </div>

            <div className="field-group">
              <small>Reporting Frequency</small>
              <select 
                value={signUpData.reportingFrequency}
                onChange={(e) => setSignUpData({...signUpData, reportingFrequency: e.target.value})}
              >
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
              </select>
            </div>

            <div className="field-group">
              <small>Required Report Types</small>
              <div className="checkbox-group">
                {['FINANCIAL', 'OPERATIONAL', 'AGREEMENT_COMPLIANCE'].map((type) => (
                  <label key={type} className="checkbox-pill">
                    <input 
                      type="checkbox"
                      checked={signUpData.requiredReportTypes.includes(type)}
                      onChange={() => handleReportTypeChange(type)}
                    />
                    {type.replace(/_/g, ' ')}
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="login-btn highlight" disabled={loading}>
              {loading ? <Loader2 size={18} className="spin" /> : 'Complete Sign Up & Register'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}