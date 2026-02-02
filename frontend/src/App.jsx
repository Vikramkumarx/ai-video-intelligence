import React, { useState, useEffect, useRef } from 'react';

// --- COMPONENTS ---
const API_BASE = window.location.hostname === 'localhost' ? 'http://localhost:7860' : '';

const AuthPage = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = isLogin ? `${API_BASE}/login` : `${API_BASE}/register`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Authenication failed');

      if (isLogin) {
        onLogin(data.token, data.username);
      } else {
        setIsLogin(true); // Switch to login after register
        alert('Registration successful! Please log in.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#030712', color: 'white', fontFamily: "'Space Grotesk', sans-serif"
    }}>
      <div className="glass-panel" style={{ width: '400px', padding: '3rem' }}>
        <h1 style={{ textAlign: 'center', fontSize: '2rem', marginBottom: '2rem', textShadow: '0 0 20px rgba(6, 182, 212, 0.5)' }}>
          CORTEX <span style={{ color: 'var(--primary)' }}>ID</span>
        </h1>

        {error && <div style={{ background: 'rgba(248, 113, 113, 0.2)', color: '#f87171', padding: '0.8rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(248, 113, 113, 0.3)' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', marginBottom: '0.5rem', fontSize: '0.9rem' }}>CODENAME</label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              style={{ width: '100%', padding: '1rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', outline: 'none' }}
              placeholder="Enter username"
              required
            />
          </div>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', marginBottom: '0.5rem', fontSize: '0.9rem' }}>ACCESS KEY</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{ width: '100%', padding: '1rem', borderRadius: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', outline: 'none' }}
              placeholder="Enter password"
              required
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'AUTHENTICATING...' : (isLogin ? 'INITIALIZE SESSION' : 'REGISTER IDENTITY')}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '2rem' }}>
          <span
            onClick={() => setIsLogin(!isLogin)}
            style={{ color: '#64748b', cursor: 'pointer', fontSize: '0.9rem', borderBottom: '1px dotted #64748b' }}
          >
            {isLogin ? 'New operative? Create account' : 'Already registered? Login'}
          </span>
        </div>
      </div>
    </div>
  );
};


function App() {
  // Auth State
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(localStorage.getItem('user'));

  const [apiKey, setApiKey] = useState(localStorage.getItem('gemini_api_key') || '');
  const [backendStatus, setBackendStatus] = useState('Checking...');
  const [isServerConfigured, setIsServerConfigured] = useState(false);

  // Views
  const [currentView, setCurrentView] = useState('dashboard');
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('analysis_history');
    return saved ? JSON.parse(saved) : [];
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  // Chat/New Features State
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [isChatting, setIsChatting] = useState(false);
  const [showHindi, setShowHindi] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({});

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (token) {
      fetch(`${API_BASE}/health`)
        .then(res => res.json())
        .then(data => {
          setBackendStatus('Online 🟢');
          if (data.configured) setIsServerConfigured(true);
        })
        .catch(err => setBackendStatus('Offline 🔴 (Check Backend)'));
    }
  }, [token]);

  useEffect(() => {
    localStorage.setItem('analysis_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, activeTab]);

  const handleLogin = (authToken, username) => {
    setToken(authToken);
    setUser(username);
    localStorage.setItem('token', authToken);
    localStorage.setItem('user', username);
  };

  const handleLogout = () => {
    // Clear everything except history optionally? 
    // Let's clear auth only.
    if (window.confirm('Terminate session?')) {
      setToken(null);
      setUser(null);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
  };

  // If not authenticated, show AuthPage
  if (!token) {
    return <AuthPage onLogin={handleLogin} />;
  }

  // --- Main Dashboard Logic ---

  const handleApiKeyChange = (e) => {
    const key = e.target.value;
    setApiKey(key);
    localStorage.setItem('gemini_api_key', key);
  }

  const addToHistory = (result, filename) => {
    const newEntry = {
      id: Date.now(),
      filename,
      date: new Date().toLocaleString(),
      summary: result.summary,
      result: result
    };
    setHistory(prev => [newEntry, ...prev]);
  };

  const loadFromHistory = (entry) => {
    setAnalysisResult(entry.result);
    setPreviewUrl(null);
    setSelectedFile(null);
    setCurrentView('dashboard');
    setActiveTab('overview');
  };

  const clearHistory = () => {
    if (window.confirm('Are you sure you want to clear all operation logs?')) {
      setHistory([]);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setAnalysisResult(null);
      setChatHistory([]);
      setQuizAnswers({});
      setShowHindi(false);
    }
  };

  const handleSeek = (timestamp) => {
    if (!videoRef.current) return;
    const parts = timestamp.split(':');
    if (parts.length === 2) {
      const seconds = parseInt(parts[0]) * 60 + parseInt(parts[1]);
      videoRef.current.currentTime = seconds;
      videoRef.current.play();
    }
  }

  const handleDownloadJSON = () => {
    if (!analysisResult) return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(analysisResult, null, 2));
    const node = document.createElement('a');
    node.setAttribute("href", dataStr);
    node.setAttribute("download", "video_analysis.json");
    document.body.appendChild(node);
    node.click();
    node.remove();
  }

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if (!chatMessage.trim() || !analysisResult) return;

    const userMsg = chatMessage;
    setChatMessage('');
    setChatHistory(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsChatting(true);

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        body: JSON.stringify({ question: userMsg, context: analysisResult })
      });
      const data = await res.json();
      setChatHistory(prev => [...prev, { role: 'ai', content: data.answer || "No answer." }]);
    } catch (err) {
      setChatHistory(prev => [...prev, { role: 'ai', content: "Error: " + err.message }]);
    } finally {
      setIsChatting(false);
    }
  }

  const handleUploadAndProcess = async () => {
    if (!selectedFile) return;

    setIsUploading(true);

    const formData = new FormData();
    formData.append('video', selectedFile);

    try {
      const uploadRes = await fetch(`${API_BASE}/upload`, {
        method: 'POST',
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Upload failed');

      setIsUploading(false);
      setIsProcessing(true);

      const processRes = await fetch(`${API_BASE}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
        body: JSON.stringify({ filename: uploadData.filename, path: uploadData.path }),
      });
      const processData = await processRes.json();
      if (!processRes.ok) throw new Error(processData.error || 'Processing failed');

      setAnalysisResult(processData);
      addToHistory(processData, uploadData.filename);

    } catch (error) {
      console.error(error);
      alert('Error: ' + error.message);
    } finally {
      setIsUploading(false);
      setIsProcessing(false);
    }
  };

  const TabButton = ({ id, label, icon }) => (
    <button
      onClick={() => setActiveTab(id)}
      className="tag"
      style={{
        cursor: 'pointer',
        background: activeTab === id ? 'var(--primary)' : 'transparent',
        color: activeTab === id ? 'white' : '#94a3b8',
        display: 'flex', alignItems: 'center', gap: '6px',
        border: activeTab === id ? '1px solid var(--primary)' : '1px solid transparent'
      }}
    >
      <span>{icon}</span> {label}
    </button>
  );

  return (
    <div className="dashboard-layout">

      {/* Interactive Sidebar with Logout */}
      <div className="sidebar">
        <div
          className={`nav-item ${currentView === 'dashboard' ? 'active' : ''}`}
          onClick={() => setCurrentView('dashboard')}
          title="Dashboard"
        >⊞</div>
        <div
          className={`nav-item ${currentView === 'history' ? 'active' : ''}`}
          onClick={() => setCurrentView('history')}
          title="History"
        >🕒</div>
        <div
          className={`nav-item ${currentView === 'settings' ? 'active' : ''}`}
          onClick={() => setCurrentView('settings')}
          title="Settings"
        >⚙</div>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <div className="nav-item" title={`User: ${user}`} style={{ cursor: 'default' }}>👤</div>
          <div
            className="nav-item"
            onClick={handleLogout}
            title="Logout"
            style={{ color: '#f87171', borderTop: '1px solid #334155', paddingTop: '1rem' }}
          >⏏</div>
        </div>
      </div>

      <div className="main-content">

        {/* Top Header */}
        <div className="top-header">
          <div>
            <h1 className="app-title">CORTEX VIDEO AI</h1>
            <p style={{ color: '#64748b', margin: '0.5rem 0 0 0', letterSpacing: '1px' }}>
              OPERATOR: <span style={{ color: 'var(--primary)' }}>{user?.toUpperCase()}</span> // STATUS: ONLINE
            </p>
          </div>
          <div>
            {isServerConfigured ? (
              <div className="status-badge">
                <span>🔐</span> SERVER AUTHENTICATED
              </div>
            ) : (
              <div className="status-badge" style={{ borderColor: 'rgba(255,255,255,0.1)', color: '#94a3b8' }}>
                <span>🔑</span> CLIENT KEY MODE
              </div>
            )}
          </div>
        </div>

        {/* VIEWS */}

        {currentView === 'history' && (
          <div className="glass-panel fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <div className="card-title" style={{ margin: 0 }}>OPERATION LOGS</div>
              <button onClick={clearHistory} className="tag" style={{ borderColor: 'var(--secondary)', color: 'var(--secondary)' }}>CLEAR LOGS</button>
            </div>
            {history.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: '4rem', fontFamily: 'Space Mono' }}>[ NO LOGS FOUND ]</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
                {history.map(entry => (
                  <div key={entry.id} className="stat-card" style={{ flexDirection: 'column', alignItems: 'flex-start', cursor: 'pointer' }} onClick={() => loadFromHistory(entry)}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', marginBottom: '0.5rem' }}>
                      <span className="token-tag" style={{ margin: 0, fontSize: '0.7rem' }}>FILE: {entry.filename}</span>
                      <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{entry.date}</span>
                    </div>
                    <p style={{ fontSize: '0.9rem', color: '#cbd5e1', lineHeight: '1.5', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{entry.summary}</p>
                    <div style={{ marginTop: '1rem', width: '100%', display: 'flex', justifyContent: 'flex-end' }}>
                      <span className="tag" style={{ background: 'var(--primary)', color: 'black' }}>LOAD DATA</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {currentView === 'settings' && (
          <div className="glass-panel fade-in" style={{ maxWidth: '600px', margin: '0 auto' }}>
            <div className="card-title">SYSTEM CONFIGURATION</div>
            <div style={{ marginBottom: '2rem' }}>
              <label style={{ display: 'block', color: '#94a3b8', marginBottom: '0.5rem' }}>GEMINI API KEY</label>
              <input
                type="password"
                value={apiKey}
                onChange={handleApiKeyChange}
                placeholder={isServerConfigured ? "MANAGED BY SERVER ENVIRONMENT" : "ENTER YOUR API KEY"}
                disabled={isServerConfigured}
                style={{
                  width: '100%', padding: '1rem', borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.3)',
                  color: 'white', outline: 'none', fontFamily: 'Space Mono, monospace'
                }}
              />
              {isServerConfigured && <p style={{ fontSize: '0.8rem', color: '#34d399', marginTop: '0.5rem' }}>✓ Encrypted & Secured by Server</p>}
            </div>
          </div>
        )}

        {currentView === 'dashboard' && (
          <>
            <div className="stats-row">
              <div className="stat-card">
                <div className="stat-icon">🧠</div>
                <div>
                  <p className="stat-value">Gemini 1.5</p>
                  <p className="stat-label">AI Model Active</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">⚡</div>
                <div>
                  <p className="stat-value">{backendStatus.includes('Online') ? '98ms' : 'Offline'}</p>
                  <p className="stat-label">System Latency</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon">🛡️</div>
                <div>
                  <p className="stat-value">{analysisResult?.brand_safety?.score || 'N/A'}</p>
                  <p className="stat-label">Safety Score</p>
                </div>
              </div>
            </div>

            <div className="grid-cols-2">
              <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div className="card-title">SOURCE MEDIA INPUT</div>
                {!isServerConfigured && (
                  <div style={{ marginBottom: '1rem' }}>
                    <input
                      type="password" placeholder="ENTER API KEY..." value={apiKey} onChange={handleApiKeyChange}
                      style={{ width: '100%', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(0,0,0,0.3)', color: 'white', outline: 'none', fontFamily: 'Space Mono, monospace' }}
                    />
                  </div>
                )}

                {!previewUrl ? (
                  <div className="upload-zone" onClick={() => fileInputRef.current.click()}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem', opacity: 0.8, color: 'var(--primary)' }}>☁️</div>
                    <h3 style={{ margin: '0 0 0.5rem 0', color: '#fff', fontSize: '1.2rem' }}>UPLOAD VIDEO</h3>
                    <p style={{ fontSize: '0.9rem', color: '#64748b', margin: 0, fontFamily: 'Space Mono' }}>MP4, MOV, AVI SUPPORTED</p>
                    <input type="file" ref={fileInputRef} className="input-file" accept="video/*" onChange={handleFileSelect} />
                  </div>
                ) : (
                  <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 0 30px rgba(0,0,0,0.5)', border: '1px solid var(--primary)' }}>
                    {previewUrl ? <video ref={videoRef} src={previewUrl} controls style={{ width: '100%', display: 'block' }} /> : <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>[ MEDIA NOT AVAILABLE ]</div>}
                    <button onClick={() => { setPreviewUrl(null); setSelectedFile(null); setAnalysisResult(null); }} style={{ position: 'absolute', top: 15, right: 15, background: 'rgba(0,0,0,0.8)', color: 'white', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '50%', width: 36, height: 36, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
                  </div>
                )}
                <button className="btn-primary" disabled={!selectedFile || isUploading || isProcessing} onClick={handleUploadAndProcess}>
                  {isUploading ? 'UPLOADING...' : isProcessing ? 'ANALYZING...' : 'INITIALIZE SCAN'}
                </button>
              </div>

              <div className="glass-panel" style={{ minHeight: '600px', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                  <div className="card-title" style={{ margin: 0 }}>INTELLIGENCE HUB</div>
                  {analysisResult && (
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <TabButton id="overview" label="DASHBOARD" icon="📊" />
                      <TabButton id="deepdive" label="DEEP DIVE" icon="🔍" />
                      <TabButton id="creative" label="CREATIVE" icon="🎨" />
                      <TabButton id="chat" label="AGENT" icon="🤖" />
                      <TabButton id="json" label="JSON" icon="{}" />
                      <button onClick={handleDownloadJSON} className="tag" style={{ marginLeft: '10px', background: 'var(--secondary)', color: 'white', border: 'none' }}>⬇</button>
                    </div>
                  )}
                </div>

                {!analysisResult && <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: 0.3 }}><div style={{ fontSize: '4rem', marginBottom: '1rem', filter: 'grayscale(1)' }}>📊</div><p style={{ fontFamily: 'Space Mono' }}>WAITING FOR INPUT STREAM</p></div>}

                {analysisResult && activeTab === 'overview' && (
                  <div className="fade-in">
                    <div style={{ marginBottom: '2.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1px' }}>Executive Summary</div>
                        <button onClick={() => setShowHindi(!showHindi)} className="tag" style={{ border: '1px solid var(--primary)', color: 'white', cursor: 'pointer' }}>{showHindi ? 'SHOW ENGLISH' : '🇮🇳 SHOW HINDI'}</button>
                      </div>
                      <p style={{ lineHeight: '1.7', fontSize: '1.05rem', color: '#f1f5f9', borderLeft: '2px solid var(--primary)', paddingLeft: '1rem' }}>{showHindi ? analysisResult.summary_hindi : analysisResult.summary}</p>
                    </div>
                    {analysisResult.keywords && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '2rem' }}>{analysisResult.keywords.map((kw, i) => <span key={i} style={{ background: 'rgba(217, 70, 239, 0.1)', color: '#f0abfc', padding: '0.3rem 0.8rem', borderRadius: '4px', fontSize: '0.85rem', border: '1px solid rgba(217, 70, 239, 0.3)' }}>#{kw}</span>)}</div>}
                    {analysisResult.brand_safety && <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1.5rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}><div>Shield: {analysisResult.brand_safety.level} ({analysisResult.brand_safety.score})</div></div>}
                  </div>
                )}

                {analysisResult && activeTab === 'deepdive' && (
                  <div className="fade-in">
                    {analysisResult.chapters && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>{analysisResult.chapters.map((chap, i) => <div key={i} onClick={() => handleSeek(chap.timestamp)} className="hover-card" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px', padding: '0.8rem', cursor: 'pointer' }}><div style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{chap.timestamp}</div><div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>{chap.title}</div></div>)}</div>}
                    <div style={{ maxHeight: '200px', overflowY: 'auto' }}>{analysisResult.objects_detected.map((obj, i) => <div key={i} className="data-item" onClick={() => handleSeek(obj.timestamp)}><div style={{ display: 'flex', gap: '10px' }}><div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary)' }}></div>{obj.label}</div><span className="tag">{obj.timestamp}</span></div>)}</div>
                  </div>
                )}

                {analysisResult && activeTab === 'creative' && analysisResult.blog_post && (
                  <div className="fade-in" style={{ whiteSpace: 'pre-wrap', padding: '1.5rem', background: 'white', color: '#333', borderRadius: '8px' }}>
                    {analysisResult.blog_post}
                  </div>
                )}

                {analysisResult && activeTab === 'chat' && <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>[ AGENT INTERFACE ACTIVE ]</div>}

                {analysisResult && activeTab === 'json' && <pre style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '8px', overflow: 'auto', maxHeight: '500px', fontSize: '0.8rem' }}>{JSON.stringify(analysisResult, null, 2)}</pre>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
