import React from "react";
import { HelpCircle } from "lucide-react";
import greenLogo from "../green.png";

const Sidebar = ({ onOpenHelp, isOpenMobile, onCloseMobile, children }) => {
  return (
    <aside
      className={`sidebar ${isOpenMobile ? "is-mobile-open" : ""}`}
      aria-label="Crime filters and intersection details"
    >
      <header className="sidebar__header">
        <div className="sidebar__brand">
          <img
            src={greenLogo}
            alt="City of Detroit emblem"
            className="sidebar__logo"
          />
          <div>
            <h1 className="sidebar__title">Detroit Crime Viewer</h1>
          </div>
        </div>
        <div className="sidebar__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenHelp}
            title="About Detroit Crime Viewer"
            aria-label="Open help and information"
          >
            <HelpCircle size={21} />
          </button>
          {isOpenMobile && (
            <button
              type="button"
              className="mobile-map-btn"
              onClick={onCloseMobile}
            >
              View Map
            </button>
          )}
        </div>
      </header>
      <div className="sidebar__body">{children}</div>
    </aside>
  );
};

export default Sidebar;
