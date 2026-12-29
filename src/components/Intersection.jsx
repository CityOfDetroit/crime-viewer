import React from "react";
import { Crosshair, X } from "lucide-react";
import { formatIncidentDate, formatIncidentTime } from "../utils/dates";

const IncidentCard = ({ incident }) => {
  return (
    <article className="incident-item">
      <div className="incident-item__offense">{incident.description}</div>
      <dl className="incident-item__grid">
        <div className="incident-item__pair">
          <dt>Date</dt>
          <dd>{formatIncidentDate(incident.occurredAt)}</dd>
        </div>
        <div className="incident-item__pair">
          <dt>Time</dt>
          <dd>{formatIncidentTime(incident.occurredAt)}</dd>
        </div>
        <div className="incident-item__pair">
          <dt>Report #</dt>
          <dd className="incident-item__mono">{incident.reportNumber}</dd>
        </div>
      </dl>
    </article>
  );
};

const Intersection = ({ intersection, onClose }) => {
  if (!intersection) return null;
  const { label, neighborhood, councilDistrict, incidents } = intersection;
  const areaMeta = [
    neighborhood,
    councilDistrict ? `District ${councilDistrict}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="panel-card intersection-card" aria-live="polite">
      <div className="panel-card__header">
        <div className="intersection-card__title-wrap">
          <Crosshair size={19} className="panel-card__icon" />
          <div>
            <h2 className="intersection-card__title">{label}</h2>
            {areaMeta && (
              <div className="intersection-card__subtitle">{areaMeta}</div>
            )}
          </div>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          onClick={onClose}
          title="Clear selected intersection"
          aria-label="Clear selected intersection"
        >
          <X size={17} />
        </button>
      </div>

      <div className="intersection-card__list">
        {incidents.map((inc, idx) => (
          <IncidentCard
            key={`${inc.id}_${inc.entryId}_${idx}`}
            incident={inc}
          />
        ))}
      </div>

      <footer className="panel-card__footer">
        <strong>{incidents.length}</strong> matching incident
        {incidents.length === 1 ? "" : "s"}
      </footer>
    </section>
  );
};

export default Intersection;
