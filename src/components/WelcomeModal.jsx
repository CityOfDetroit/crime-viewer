import React, { useEffect } from "react";
import { Crosshair, ExternalLink, Filter, Search, X } from "lucide-react";

const WelcomeModal = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <header className="modal-card__header">
          <h2 id="welcome-modal-title">
            Welcome to the City of Detroit Crime Viewer
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </header>

        <div className="modal-card__body">
          <div className="notice-box">
            Please submit all feedback to{" "}
            <a
              href="https://app.smartsheet.com/b/form/4b5e8883ad654704b7d04d1f9c747896"
              target="_blank"
              rel="noopener noreferrer"
            >
              this web form <ExternalLink size={13} />
            </a>
            .
          </div>

          <p>
            You can use this tool to view crimes which occurred in the City of
            Detroit over the past year.
          </p>

          <ul className="guide-list">
            <li>
              <Filter size={17} className="guide-list__icon" />
              <span>
                Adjust the <strong>date range</strong>, narrow by{" "}
                <strong>council district</strong> or{" "}
                <strong>neighborhood</strong>, or filter{" "}
                <strong>crime types</strong> to change which incidents appear on
                the map — and click <strong>Download CSV</strong> to export the
                matching dataset.
              </span>
            </li>
            <li>
              <Search size={17} className="guide-list__icon" />
              <span>
                <strong>Search for an address</strong> using the search bar in
                the top left of the map, or click the{" "}
                <strong>geolocate</strong>{" "}
                <Crosshair
                  size={14}
                  style={{ verticalAlign: "text-bottom" }}
                />{" "}
                button to zoom to your current location.
              </span>
            </li>
            <li>
              <Crosshair size={17} className="guide-list__icon" />
              <span>
                Click <strong>an intersection on the map</strong> to bring up
                more information about the incidents which occurred there and
                match the current set of filters.
              </span>
            </li>
          </ul>

          <p>
            Do you want to access the raw data behind this tool? Visit the{" "}
            <a
              href="https://data.detroitmi.gov/datasets/8e532daeec1149879bd5e67fdd9c8be0_0/explore"
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>RMS Crime Incidents dataset</strong>{" "}
              <ExternalLink size={13} />
            </a>{" "}
            on the City&apos;s Open Data Portal.
          </p>

          <div className="notice-box notice-box--muted">
            <div className="notice-box__title">A note on anonymization</div>
            <p>
              In order to protect the privacy of individuals connected to these
              incidents, the geographic coordinates of all incidents have been
              snapped to a nearby intersection. The coordinates and address
              provided in this data reflect the nearby anonymized intersection.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WelcomeModal;
