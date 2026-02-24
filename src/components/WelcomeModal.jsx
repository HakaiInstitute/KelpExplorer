import { useState, useEffect } from "react";

const STORAGE_KEY = "kelpexplorer_welcome_seen";

export default function WelcomeModal() {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) {
      setOpen(true);
    }
  }, []);

  const handleClose = (remember = false) => {
    if (remember) {
      localStorage.setItem(STORAGE_KEY, "true");
    }
    setClosing(true);
    setTimeout(() => setOpen(false), 280);
  };

  if (!open) return null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&display=swap');

        @keyframes welcomeIn {
          from {
            opacity: 0;
            transform: translateY(-18px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes welcomeOut {
          from {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          to {
            opacity: 0;
            transform: translateY(10px) scale(0.98);
          }
        }

        @keyframes overlayIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes overlayOut {
          from { opacity: 1; }
          to { opacity: 0; }
        }

        .welcome-overlay {
          position: fixed;
          inset: 0;
          background: rgba(5, 22, 22, 0.78);
          backdrop-filter: blur(5px);
          -webkit-backdrop-filter: blur(5px);
          z-index: 2000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          animation: overlayIn 0.3s ease forwards;
        }

        .welcome-overlay.closing {
          animation: overlayOut 0.28s ease forwards;
        }

        .welcome-modal {
          background: #ffffff;
          border-radius: 14px;
          max-width: 560px;
          width: 100%;
          box-shadow:
            0 32px 80px rgba(0, 0, 0, 0.35),
            0 0 0 1px rgba(15, 118, 110, 0.12);
          overflow: hidden;
          animation: welcomeIn 0.38s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        .welcome-modal.closing {
          animation: welcomeOut 0.26s ease forwards;
        }

        .welcome-header {
          padding: 32px 36px 26px;
          position: relative;
          background: #ffffff;
        }

        .welcome-header::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #134e4a 0%, #0f766e 40%, #0d9488 70%, #5eead4 100%);
        }

        .welcome-close-btn {
          position: absolute;
          top: 16px;
          right: 16px;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: #f1f5f9;
          color: #64748b;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          line-height: 1;
          transition: background 0.15s ease, color 0.15s ease;
          padding: 0;
        }

        .welcome-close-btn:hover {
          background: #e2e8f0;
          color: #374151;
        }

        .welcome-eyebrow {
          font-family: 'Roboto', sans-serif;
          font-size: 0.68rem;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #0f766e;
          margin: 0 0 10px;
        }

        .welcome-title {
          font-family: 'Cormorant Garamond', Georgia, 'Times New Roman', serif;
          font-size: 2.5rem;
          font-weight: 600;
          color: #134e4a;
          line-height: 1.05;
          margin: 0 0 10px;
          letter-spacing: -0.02em;
        }

        .welcome-subtitle {
          font-family: 'Roboto', sans-serif;
          font-size: 0.8rem;
          color: #94a3b8;
          letter-spacing: 0.04em;
          margin: 0;
          font-weight: 400;
        }

        .welcome-divider {
          height: 1px;
          background: linear-gradient(90deg, #e2e8f0 0%, transparent 100%);
          margin: 0;
          flex-shrink: 0;
        }

        .welcome-body {
          padding: 26px 36px 22px;
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .welcome-para {
          font-family: 'Roboto', sans-serif;
          font-size: 0.895rem;
          line-height: 1.78;
          color: #374151;
          margin: 0;
        }

        .welcome-acknowledgment {
          border-left: 3px solid #0f766e;
          padding: 14px 18px 14px 20px;
          background: rgba(15, 118, 110, 0.04);
          border-radius: 0 8px 8px 0;
        }

        .welcome-acknowledgment .welcome-para {
          color: #1e3a35;
          font-size: 0.87rem;
          line-height: 1.8;
        }

        .welcome-footer {
          padding: 14px 36px 26px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-top: 1px solid #f1f5f9;
        }

        .welcome-dont-show {
          font-family: 'Roboto', sans-serif;
          font-size: 0.76rem;
          color: #b0bec5;
          background: none;
          border: none;
          cursor: pointer;
          padding: 4px 0;
          text-decoration: underline;
          text-underline-offset: 3px;
          text-decoration-color: transparent;
          transition: color 0.15s ease, text-decoration-color 0.15s ease;
        }

        .welcome-dont-show:hover {
          color: #64748b;
          text-decoration-color: #64748b;
        }

        .welcome-enter-btn {
          font-family: 'Roboto', sans-serif;
          font-size: 0.875rem;
          font-weight: 500;
          letter-spacing: 0.025em;
          color: white;
          background: linear-gradient(135deg, #134e4a 0%, #0f766e 100%);
          border: none;
          border-radius: 8px;
          padding: 10px 22px;
          cursor: pointer;
          transition: transform 0.15s ease, box-shadow 0.15s ease;
          box-shadow: 0 2px 10px rgba(15, 118, 110, 0.3);
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .welcome-enter-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 5px 18px rgba(15, 118, 110, 0.38);
        }

        .welcome-enter-btn:active {
          transform: translateY(0);
          box-shadow: 0 2px 8px rgba(15, 118, 110, 0.25);
        }

        .welcome-arrow {
          font-size: 1rem;
          transition: transform 0.15s ease;
        }

        .welcome-enter-btn:hover .welcome-arrow {
          transform: translateX(3px);
        }
      `}</style>

      <div
        className={`welcome-overlay${closing ? " closing" : ""}`}
        onClick={() => handleClose()}
      >
        <div
          className={`welcome-modal${closing ? " closing" : ""}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="welcome-header">
            <button
              className="welcome-close-btn"
              onClick={() => handleClose()}
              aria-label="Close"
            >
              ×
            </button>
            <p className="welcome-eyebrow">Welcome</p>
            <h1 className="welcome-title">KelpExplorer</h1>
            <p className="welcome-subtitle">
              British Columbia Coast &nbsp;·&nbsp; 1985–2024
            </p>
          </div>

          <div className="welcome-divider" />

          {/* Body */}
          <div className="welcome-body">
            <p className="welcome-para">
              KelpExplorer invites you to discover where and how kelp forests
              grow along the British Columbia coast, bringing together multiple
              data sources to explore these vital marine ecosystems.
            </p>

            <div className="welcome-acknowledgment">
              <p className="welcome-para">
                These kelp forests grow in territories where First Nations have
                been stewards for millennia, maintaining relationships with kelp
                forests that are cultural, ecological, and reciprocal. If your
                work involves kelp in a specific territory, we encourage you to
                engage respectfully with the Nations who hold governance
                authority over these waters—their knowledge, values, and
                decision-making processes are essential to meaningful and
                equitable stewardship.
              </p>
            </div>

            <p className="welcome-para">
              We hope KelpExplorer supports collaborative efforts that honor
              diverse ways of knowing and sustaining thriving kelp forests for
              generations to come.
            </p>
          </div>

          {/* Footer */}
          <div className="welcome-footer">
            <button
              className="welcome-dont-show"
              onClick={() => handleClose(true)}
            >
              Don&apos;t show again
            </button>
            <button
              className="welcome-enter-btn"
              onClick={() => handleClose()}
            >
              Explore the map
              <span className="welcome-arrow">→</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
