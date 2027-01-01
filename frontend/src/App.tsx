import { useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
  useParams,
  Navigate,
} from "react-router-dom";
import EditorPage from "./pages/EditorPage";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  Link2,
  ChevronDown,
  Clock3,
  FilePlus2,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LoaderCircle,
  Moon,
  MoreHorizontal,
  Search,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  documentService,
  type ASTDocument,
} from "./services/document.service";
import "./App.css";

type NavigationItem = "Dashboard" | "My Documents" | "Shared Documents" | "Settings";

function DashboardPage() {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<ASTDocument[]>([]);
  const [sharedDocuments, setSharedDocuments] = useState<ASTDocument[]>([]);
  const [activePage, setActivePage] = useState<NavigationItem>("Dashboard");
  const [search, setSearch] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [sharingDocument, setSharingDocument] = useState<ASTDocument | null>(null);
  const [invitationRole, setInvitationRole] = useState<"editor" | "viewer">("editor");
  const [invitation, setInvitation] = useState<Awaited<ReturnType<typeof documentService.createInvitation>> | null>(null);
  const [creatingInvitation, setCreatingInvitation] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invitationLink, setInvitationLink] = useState("");
  const [joiningInvitation, setJoiningInvitation] = useState(false);


  const loadDocuments = async () => {
    try {
      const result = await documentService.getAll();
      setError("");
      setDocuments(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load documents.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([documentService.getAll(), documentService.getShared()])
      .then(([ownedResult, sharedResult]) => {
        if (cancelled) return;

        if (ownedResult.status === "fulfilled") {
          setDocuments(ownedResult.value);
        } else {
          setDocuments([]);
        }

        if (sharedResult.status === "fulfilled") {
          setSharedDocuments(sharedResult.value);
        } else {
          setSharedDocuments([]);
        }

        const failures = [ownedResult, sharedResult]
          .filter((result) => result.status === "rejected")
          .map((result) =>
            result.reason instanceof Error
              ? result.reason.message
              : "Unable to load documents."
          );

        setError(failures.join(" "));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((document) =>
      document.title.toLowerCase().includes(search.toLowerCase())
    );
  }, [documents, search]);

  const handleCreateInvitation = async () => {
    if (!sharingDocument) return;
    try {
      setCreatingInvitation(true);
      setError("");
      const result = await documentService.createInvitation(
        sharingDocument.documentId,
        invitationRole
      );
      setInvitation(result);
      setNotice("Invitation link generated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate invitation.");
    } finally {
      setCreatingInvitation(false);
    }
  };
  const handleJoinInvitation = async () => {
    const value = invitationLink.trim();
    if (!value) {
      setError("Paste an invitation link or invitation token.");
      return;
    }

    try {
      setJoiningInvitation(true);
      setError("");
      const match = value.match(/\/invite\/([^/?#]+)/i);
      const token = match ? decodeURIComponent(match[1]) : value;
      const result = await documentService.acceptInvitation(token);
      const refreshed = await documentService.getShared();
      setSharedDocuments(refreshed);
      setInvitationLink("");
      setNotice("You joined the shared document successfully.");
      navigate(`/documents/${result.documentId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to join this document. Check the invitation link.");
    } finally {
      setJoiningInvitation(false);
    }
  };

  const handleCreateDocument = async () => {
    const title = newTitle.trim();

    if (!title) return;

    try {
      setCreating(true);
      setError("");

      const created = await documentService.create({
        documentId: crypto.randomUUID(),
        title,
        nodes: [],
      });

      setDocuments((current) => [created, ...current]);
      setNewTitle("");
      setShowCreateModal(false);
      setNotice("Document created successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create document.");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    const confirmed = window.confirm("Are you sure you want to delete this document?");

    if (!confirmed) return;

    try {
      await documentService.delete(documentId);
      setDocuments((current) =>
        current.filter((document) => document.documentId !== documentId)
      );
      setNotice("Document deleted successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete document.");
    }
  };

  const navigation = [
    { label: "Dashboard" as const, icon: LayoutDashboard },
    { label: "My Documents" as const, icon: FileText },
    { label: "Shared Documents" as const, icon: Users },
    { label: "Settings" as const, icon: Settings },
  ];

  const displayedDocuments =
    activePage === "Shared Documents" ? sharedDocuments.filter((document) => document.title.toLowerCase().includes(search.toLowerCase())) : filteredDocuments;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="SyncDoc home">
          <span className="brand-mark">
            <FileText size={22} />
          </span>
          <span className="brand-name">sync<span>doc</span></span>
        </a>

        <div className="workspace-switcher">
          <div className="workspace-avatar">S</div>
          <div className="workspace-info">
            <strong>My Workspace</strong>
            <span>Personal workspace</span>
          </div>
          <ChevronDown size={16} />
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => setActivePage(label)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {label === "My Documents" && documents.length > 0 && (
                <span className="nav-count">{documents.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><Sparkles size={17} /></div>
            <strong>Ideas come together.</strong>
            <p>Create, collaborate and keep every thought organized.</p>
          </div>
          <button className="profile-row">
            <div className="profile-avatar">S</div>
            <div className="profile-info">
              <strong>My Account</strong>
              <span>Personal workspace</span>
            </div>
            <MoreHorizontal size={18} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search documents..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd>? K</kbd>
            </label>
            <button
              className="icon-button"
              title="Toggle theme"
              onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={19} /> : <Sun size={19} />}
            </button>
            <button className="icon-button notification-button" title="Notifications">
              <Bell size={19} />
              <span />
            </button>
          </div>
        </header>

        <div className="page-content">
          {activePage === "Settings" ? (
            <section className="simple-page">
              <div className="page-heading">
                <div>
                  <span className="eyebrow">PREFERENCES</span>
                  <h1>Settings</h1>
                  <p>Customize your SyncDoc workspace.</p>
                </div>
              </div>
              <div className="settings-panel">
                <h3>Appearance</h3>
                <p>Choose the theme you prefer for your workspace.</p>
                <div className="theme-options">
                  <button className={theme === "light" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("light")}>
                    <Sun size={18} /> Light mode {theme === "light" && <Check size={16} />}
                  </button>
                  <button className={theme === "dark" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("dark")}>
                    <Moon size={18} /> Dark mode {theme === "dark" && <Check size={16} />}
                  </button>
                </div>
              </div>
            </section>
          ) : activePage === "Shared Documents" ? (
            <section className="simple-page">
              <div className="page-heading">
                <div>
                  <span className="eyebrow">COLLABORATION</span>
                  <h1>Shared Documents</h1>
                  <p>Documents shared with you and your collaborators.</p>
                </div>
              </div>
              <div className="join-invitation-panel">
                <div>
                  <h3>Join a shared document</h3>
                  <p>Paste the invitation link or token shared with you.</p>
                </div>
                <div className="join-invitation-controls">
                  <input
                    type="text"
                    value={invitationLink}
                    onChange={(event) => setInvitationLink(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void handleJoinInvitation();
                    }}
                    placeholder="Paste invitation link or token"
                    aria-label="Invitation link or token"
                  />
                  <button
                    className="primary-button"
                    onClick={() => void handleJoinInvitation()}
                    disabled={joiningInvitation || !invitationLink.trim()}
                  >
                    {joiningInvitation ? <LoaderCircle className="spin" size={17} /> : <Share2 size={17} />}
                    {joiningInvitation ? "Joining..." : "Join document"}
                  </button>
                </div>
              </div>
              {loading ? (
                <div className="loading-state">
                  <LoaderCircle className="spin" size={25} />
                  <span>Loading shared documents...</span>
                </div>
              ) : sharedDocuments.filter((document) =>
                  document.title.toLowerCase().includes(search.toLowerCase())
                ).length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Share2 size={27} /></div>
                  <h3>No shared documents yet</h3>
                  <p>Documents shared with your account will appear here.</p>
                </div>
              ) : (
                <div className="document-grid">
                  {sharedDocuments
                    .filter((document) =>
                      document.title.toLowerCase().includes(search.toLowerCase())
                    )
                    .map((document) => (
                      <article
                        className="document-card"
                        key={document.documentId}
                        onClick={() => navigate(`/documents/${document.documentId}`)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            navigate(`/documents/${document.documentId}`);
                          }
                        }}
                      >
                        <div className="document-card-icon">
                          <FileText size={22} />
                        </div>
                        <h3>{document.title}</h3>
                        <p>Shared with you · {document.accessRole ?? "viewer"}</p>
                        <small>
                          Updated {document.updatedAt
                            ? new Date(document.updatedAt).toLocaleDateString()
                            : "recently"}
                        </small>
                      </article>
                    ))}
                </div>
              )}
            </section>
          ) : (
            <>
              <section className="welcome-section">
                <div>
                  <div className="eyebrow"><Sparkles size={14} /> YOUR CREATIVE WORKSPACE</div>
                  <h1>{activePage === "Dashboard" ? "Good to see you again." : "Your documents."}</h1>
                  <p>{activePage === "Dashboard" ? "Bring your thoughts together. What would you like to work on today?" : "All your documents, organized in one place."}</p>
                </div>
                <button className="primary-button" onClick={() => setShowCreateModal(true)}>
                  <FilePlus2 size={18} />
                  New document
                </button>
              </section>

              {activePage === "Dashboard" && (
                <section className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-icon violet"><FileText size={19} /></div>
                    <span>Total documents</span>
                    <strong>{documents.length}</strong>
                    <small>In your workspace</small>
                  </div>
                  <div className="stat-card">
                    <div className="stat-icon blue"><Activity size={19} /></div>
                    <span>Recent activity</span>
                    <strong>{documents.length}</strong>
                    <small>Documents available</small>
                  </div>
                  <div className="stat-card">
                    <div className="stat-icon green"><Users size={19} /></div>
                    <span>Collaborators</span>
                    <strong>0</strong>
                    <small>Collaboration coming next</small>
                  </div>
                </section>
              )}

              <section className="documents-section">
                <div className="section-heading">
                  <div>
                    <h2>{activePage === "Dashboard" ? "Recent documents" : "All documents"}</h2>
                    <p>Your latest work, right where you need it.</p>
                  </div>
                  <button className="text-button" onClick={() => setActivePage("My Documents")}>
                    View all <ArrowUpRight size={16} />
                  </button>
                </div>

                {error && (
                  <div className="alert alert-error">
                    <span>{error}</span>
                    <button onClick={() => void loadDocuments()}>Retry</button>
                  </div>
                )}

                {notice && (
                  <div className="alert alert-success">
                    <Check size={16} /> {notice}
                    <button onClick={() => setNotice("")}><X size={15} /></button>
                  </div>
                )}

                {loading ? (
                  <div className="loading-state">
                    <LoaderCircle className="spin" size={25} />
                    <span>Loading your documents...</span>
                  </div>
                ) : displayedDocuments.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">
                      {search ? <Search size={27} /> : <FolderOpen size={27} />}
                    </div>
                    <h3>{search ? "No matching documents" : "Your workspace is ready."}</h3>
                    <p>
                      {search
                        ? "Try another search term."
                        : "Create your first document and start bringing your ideas together."}
                    </p>
                    {!search && (
                      <button className="primary-button" onClick={() => setShowCreateModal(true)}>
                        <FilePlus2 size={17} /> Create your first document
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="document-grid">
                    {displayedDocuments.map((document) => (
                      <article
  className="document-card"
  key={document.documentId}
  onClick={() => navigate(`/documents/${document.documentId}`)}
  role="button"
  tabIndex={0}
  onKeyDown={(event) => {
    if (event.key === "Enter") {
      navigate(`/documents/${document.documentId}`);
    }
  }}
>
                        <div className="document-card-top">
                          <div className="document-icon"><FileText size={21} /></div>
                          <button
                            className="card-menu"
                            title="Share document"
                            onClick={(event) => {
                              event.stopPropagation();
                              setInvitation(null);
                              setError("");
                              setInvitationRole("editor");
                              setSharingDocument(document);
                            }}
                          >
                            <Share2 size={16} />
                          </button>
                          <button
                            className="card-menu"
                            title="Delete document"
                            onClick={(event) => {
  event.stopPropagation();
  void handleDeleteDocument(document.documentId);
}}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <h3>{document.title}</h3>
                        <p>{document.nodes.length} content blocks</p>
                        <div className="document-card-footer">
                          <span><Clock3 size={14} /> {document.updatedAt ? new Date(document.updatedAt).toLocaleDateString() : "Recently created"}</span>
                          <span className="document-status">Saved</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        <footer className="app-footer">
          <span>© 2026 SyncDoc</span>
          <span><span className="status-dot" /> Workspace connected</span>
        </footer>
      </main>


      {sharingDocument && (
        <div className="modal-backdrop" onClick={() => setSharingDocument(null)}>
          <div className="create-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div className="modal-icon"><Share2 size={21} /></div>
              <button className="icon-button" onClick={() => setSharingDocument(null)}><X size={19} /></button>
            </div>
            <h2>Share document</h2>
            <p>Invite people to collaborate on <strong>{sharingDocument.title}</strong>.</p>

            <label className="modal-label" htmlFor="invitation-role">Permission</label>
            <select
              id="invitation-role"
              className="modal-input"
              value={invitationRole}
              onChange={(event) => {
                setInvitationRole(event.target.value as "editor" | "viewer");
                setInvitation(null);
              }}
            >
              <option value="editor">Editor — can edit document</option>
              <option value="viewer">Viewer — can only view document</option>
            </select>

            {invitation && (
              <div className="invitation-result">
                <p>Invitation link (expires {new Date(invitation.expiresAt).toLocaleDateString()})</p>
                <input className="modal-input" readOnly value={`${window.location.origin}/invite/${invitation.token}`} />
                <div className="modal-actions">
                  <button className="secondary-button" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/invite/${invitation.token}`)}>
                    <Link2 size={16} /> Copy link
                  </button>
                  <button className="secondary-button" onClick={() => void navigator.clipboard.writeText(invitation.token)}>
                    <Copy size={16} /> Copy code
                  </button>
                </div>
              </div>
            )}

            {error && <p className="modal-error">{error}</p>}
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setSharingDocument(null)}>Close</button>
              <button className="primary-button" disabled={creatingInvitation} onClick={() => void handleCreateInvitation()}>
                {creatingInvitation ? <LoaderCircle className="spin" size={17} /> : <Share2 size={17} />}
                Generate invitation
              </button>
            </div>
          </div>
        </div>
      )}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="create-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div className="modal-icon"><FilePlus2 size={21} /></div>
              <button className="icon-button" onClick={() => setShowCreateModal(false)}><X size={19} /></button>
            </div>
            <h2>Create a new document</h2>
            <p>Give your document a name. You can change it anytime.</p>
            <label className="modal-label" htmlFor="document-title">Document name</label>
            <input
              id="document-title"
              className="modal-input"
              autoFocus
              placeholder="e.g. Project planning"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void handleCreateDocument();
              }}
            />
            {error && <p className="modal-error">{error}</p>}
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="primary-button" disabled={!newTitle.trim() || creating} onClick={() => void handleCreateDocument()}>
                {creating ? <LoaderCircle className="spin" size={17} /> : <FilePlus2 size={17} />}
                Create document
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function InvitationPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Accepting your invitation...");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const accept = async () => {
      if (!token) {
        setMessage("Invitation link is invalid.");
        setFailed(true);
        return;
      }

      try {
        const result = await documentService.acceptInvitation(token);
        if (cancelled) return;
        setMessage("Invitation accepted. Opening document...");
        navigate(`/documents/${result.documentId}`, { replace: true });
      } catch (err) {
        if (cancelled) return;
        setMessage(
          err instanceof Error ? err.message : "Unable to accept invitation."
        );
        setFailed(true);
      }
    };

    void accept();
    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-heading">
          <span className="login-eyebrow">SYNCDOC INVITATION</span>
          <h1>{failed ? "Invitation unavailable" : "Joining document"}</h1>
          <p>{message}</p>
        </div>
        {failed && (
          <button className="primary-button" onClick={() => navigate("/dashboard")}>
            Go to dashboard
          </button>
        )}
      </section>
    </main>
  );
}
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const token = sessionStorage.getItem("syncdoc_token");
  const user = sessionStorage.getItem("syncdoc_user");

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  try {
    JSON.parse(user);
  } catch {
    sessionStorage.removeItem("syncdoc_token");
    sessionStorage.removeItem("syncdoc_user");

    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public landing page */}
        <Route path="/" element={<LandingPage />} />

        {/* Workspace dashboard */}
        <Route
  path="/dashboard"
  element={
    <ProtectedRoute>
      <DashboardPage />
    </ProtectedRoute>
  }
/>

        {/* Document editor */}
        <Route
  path="/documents/:documentId"
  element={
    <ProtectedRoute>
      <EditorPage />
    </ProtectedRoute>
  }
/>

        {/* Invitation acceptance */}
        <Route
          path="/invite/:token"
          element={
            <ProtectedRoute>
              <InvitationPage />
            </ProtectedRoute>
          }
        />
        {/* Authentication page */}
<Route path="/login" element={<LoginPage />} />

        {/* Fallback */}
        <Route path="*" element={<LandingPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
