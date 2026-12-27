
import {
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  GitBranch,
  Layers3,
  LockKeyhole,
  MessageSquare,
  MousePointer2,
  Network,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import "./LandingPage.css";

const features = [
  {
    icon: Network,
    title: "Conflict-aware synchronization",
    description:
      "Built around Yjs and CRDT technology to coordinate simultaneous document edits without destructive overwrites.",
  },
  {
    icon: Layers3,
    title: "Structured document editing",
    description:
      "Organize content into structured document blocks using an Abstract Syntax Tree architecture.",
  },
  {
    icon: Users,
    title: "Collaborative workspace",
    description:
      "A foundation for teams to work on shared documents with user presence and editing awareness.",
  },
  {
    icon: LockKeyhole,
    title: "Block-level coordination",
    description:
      "Coordinate editing activity at the block level to help prevent conflicting structural changes.",
  },
  {
    icon: GitBranch,
    title: "Document transformations",
    description:
      "Designed to transform structured document content into portable PDF and HTML formats.",
  },
  {
    icon: ShieldCheck,
    title: "Content security",
    description:
      "Designed with content validation and HTML sanitization to help protect documents against unsafe content.",
  },
];

const steps = [
  {
    number: "01",
    title: "Create a document",
    description:
      "Start a structured document and organize information into meaningful content blocks.",
  },
  {
    number: "02",
    title: "Work with your team",
    description:
      "Share documents with collaborators and coordinate editing activity.",
  },
  {
    number: "03",
    title: "Keep changes synchronized",
    description:
      "Use conflict-aware synchronization to coordinate concurrent document updates.",
  },
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <nav className="landing-navbar">
        <a href="/" className="landing-brand">
          <span className="landing-brand-icon">
            <FileText size={21} />
          </span>
          <span>SyncDoc</span>
        </a>

        <div className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#about">About</a>
        </div>

        <div className="landing-nav-actions">
          <a href="/login" className="landing-signin">
            Sign in
          </a>
          <a href="/login" className="landing-nav-cta">
            Get started <ArrowRight size={16} />
          </a>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-content">
          <div className="landing-eyebrow">
            <span className="landing-eyebrow-dot" />
            Collaborative document workspace
          </div>

          <h1>
            Better collaboration.
            <span> Fewer editing conflicts.</span>
          </h1>

          <p className="landing-hero-description">
            Create structured documents, work alongside your team and
            coordinate simultaneous edits with conflict-aware
            synchronization technology.
          </p>

          <div className="landing-hero-actions">
            <a href="/login" className="landing-primary-button">
              Get started <ArrowRight size={18} />
            </a>
            <a href="#how-it-works" className="landing-secondary-button">
              Explore how it works <ChevronRight size={17} />
            </a>
          </div>

          <div className="landing-hero-points">
            <span><Check size={15} /> Structured documents</span>
            <span><Check size={15} /> Collaboration-focused</span>
            <span><Check size={15} /> Conflict-aware architecture</span>
          </div>
        </div>

        <div className="landing-preview">
          <div className="preview-window">
            <div className="preview-topbar">
              <div className="preview-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="preview-file-name">Project Specification</span>
              <div className="preview-users">
                <span className="preview-avatar avatar-one">S</span>
                <span className="preview-avatar avatar-two">P</span>
                <span className="preview-avatar avatar-three">M</span>
              </div>
            </div>

            <div className="preview-body">
              <aside className="preview-sidebar">
                <div className="preview-sidebar-heading">WORKSPACE</div>
                <div className="preview-sidebar-item active">
                  <FileText size={15} /> Project Specification
                </div>
                <div className="preview-sidebar-item">
                  <FileText size={15} /> Meeting Notes
                </div>
                <div className="preview-sidebar-item">
                  <FileText size={15} /> Development Plan
                </div>
              </aside>

              <div className="preview-document">
                <span className="preview-document-label">DOCUMENT</span>
                <h3>Project Specification</h3>
                <p>
                  A shared space for organizing ideas, requirements and
                  technical decisions.
                </p>

                <h4>Project Overview</h4>
                <div className="preview-line long" />
                <div className="preview-line medium" />
                <div className="preview-line short" />

                <h4>Technical Architecture</h4>
                <div className="preview-code">
                  <span>AST</span> + <span>Yjs</span> + <span>CRDT</span>
                </div>

                <div className="preview-cursor">
                  <span className="preview-cursor-label">Priyanshu</span>
                </div>

                <div className="preview-selection">
                  <MousePointer2 size={13} />
                  <span>Collaborative editing concept</span>
                </div>
              </div>
            </div>
          </div>

          <div className="preview-floating-card">
            <div className="preview-floating-icon">
              <GitBranch size={18} />
            </div>
            <div>
              <strong>Conflict-aware design</strong>
              <span>Built around CRDT principles</span>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-intro" id="about">
        <div className="landing-section-label">WHY SYNCDOC</div>
        <h2>Editing together shouldn't mean losing work.</h2>
        <p>
          When multiple people edit a complex document simultaneously,
          coordinating their changes becomes difficult. SyncDoc focuses on
          structured content and conflict resolution to address this
          challenge.
        </p>
      </section>

      <section className="landing-features" id="features">
        <div className="landing-section-heading">
          <div>
            <div className="landing-section-label">CORE CAPABILITIES</div>
            <h2>Designed for collaborative documents.</h2>
          </div>
          <p>
            A document architecture focused on synchronization,
            structure and coordinated editing.
          </p>
        </div>

        <div className="landing-feature-grid">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <article className="landing-feature-card" key={feature.title}>
                <div className="landing-feature-icon">
                  <Icon size={22} />
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
                <span className="landing-feature-arrow">
                  <ArrowRight size={17} />
                </span>
              </article>
            );
          })}
        </div>
      </section>

      <section className="landing-how" id="how-it-works">
        <div className="landing-section-label">HOW IT WORKS</div>
        <h2>A simpler way to approach shared documents.</h2>

        <div className="landing-steps">
          {steps.map((step) => (
            <article className="landing-step" key={step.number}>
              <span className="landing-step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-technology">
        <div className="landing-technology-content">
          <div className="landing-section-label">UNDER THE HOOD</div>
          <h2>Built around structured documents and synchronization.</h2>
          <p>
            SyncDoc combines an AST-based document model with Yjs and
            Conflict-free Replicated Data Types (CRDTs) to provide a
            foundation for coordinated multi-user editing.
          </p>

          <div className="landing-tech-list">
            <span><Check size={16} /> Abstract Syntax Trees</span>
            <span><Check size={16} /> Yjs synchronization</span>
            <span><Check size={16} /> CRDT conflict resolution</span>
            <span><Check size={16} /> Block-level coordination</span>
          </div>
        </div>

        <div className="landing-technology-visual">
          <div className="tech-node main-node">
            <FileText size={25} />
            <strong>Document</strong>
            <span>Structured content</span>
          </div>
          <div className="tech-connectors">
            <span />
            <span />
            <span />
          </div>
          <div className="tech-node-row">
            <div className="tech-node small-node">
              <Layers3 size={20} />
              <strong>AST</strong>
            </div>
            <div className="tech-node small-node">
              <Zap size={20} />
              <strong>Yjs</strong>
            </div>
            <div className="tech-node small-node">
              <Network size={20} />
              <strong>CRDT</strong>
            </div>
          </div>
          <div className="tech-connection-caption">
            Structured document synchronization architecture
          </div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="landing-cta-icon">
          <MessageSquare size={25} />
        </div>
        <h2>Make document collaboration more reliable.</h2>
        <p>
          Explore a document workspace built around structured editing
          and conflict-aware synchronization.
        </p>
        <a href="/login" className="landing-primary-button">
          Get started <ArrowRight size={18} />
        </a>
      </section>

      <footer className="landing-footer">
        <a href="/" className="landing-brand">
          <span className="landing-brand-icon">
            <FileText size={19} />
          </span>
          <span>SyncDoc</span>
        </a>

        <p>
          Collaborative Document Engine with AST Conflict Resolution.
        </p>

        <span className="landing-footer-copy">
          © {new Date().getFullYear()} SyncDoc
        </span>
      </footer>
    </main>
  );
}
