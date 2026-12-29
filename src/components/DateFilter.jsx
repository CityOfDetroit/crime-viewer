import React from "react";
import { getDateLimits } from "../utils/dates";

const DateFilter = ({ dateRange, setDateRange }) => {
  const { minDateStr, maxDateStr } = getDateLimits();
  const [startDate, endDate] = dateRange;

  const handleStartChange = (e) => {
    const nextStart = e.target.value;
    if (!nextStart) return;
    if (nextStart > endDate) {
      setDateRange([nextStart, nextStart]);
    } else {
      setDateRange([nextStart, endDate]);
    }
  };

  const handleEndChange = (e) => {
    const nextEnd = e.target.value;
    if (!nextEnd) return;
    if (nextEnd < startDate) {
      setDateRange([nextEnd, nextEnd]);
    } else {
      setDateRange([startDate, nextEnd]);
    }
  };

  return (
    <section className="filter-group">
      <h3 className="filter-group__title">Date range</h3>
      <div className="date-grid">
        <label className="date-field">
          <span className="date-field__label">From</span>
          <input
            type="date"
            name="beginning"
            className="date-field__input"
            min={minDateStr}
            max={maxDateStr}
            value={startDate}
            onChange={handleStartChange}
          />
        </label>
        <label className="date-field">
          <span className="date-field__label">To</span>
          <input
            type="date"
            name="ending"
            className="date-field__input"
            min={minDateStr}
            max={maxDateStr}
            value={endDate}
            onChange={handleEndChange}
          />
        </label>
      </div>
    </section>
  );
};

export default DateFilter;
