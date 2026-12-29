import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

const COUNCIL_DISTRICT_OPTIONS = [
  { value: "1", label: "District 1", keywords: "1 d1 district 1 one" },
  { value: "2", label: "District 2", keywords: "2 d2 district 2 two" },
  { value: "3", label: "District 3", keywords: "3 d3 district 3 three" },
  { value: "4", label: "District 4", keywords: "4 d4 district 4 four" },
  { value: "5", label: "District 5", keywords: "5 d5 district 5 five" },
  { value: "6", label: "District 6", keywords: "6 d6 district 6 six" },
  { value: "7", label: "District 7", keywords: "7 d7 district 7 seven" },
];

const AreaFilter = ({
  councilDistrict,
  neighborhood,
  neighborhoods,
  neighborhoodDistricts,
  onChangeArea,
}) => {
  const [mode, setMode] = useState(() =>
    neighborhood && !councilDistrict ? "neighborhood" : "district"
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (mode === "district") {
      if (!q) return COUNCIL_DISTRICT_OPTIONS;
      return COUNCIL_DISTRICT_OPTIONS.filter(
        (opt) =>
          opt.label.toLowerCase().includes(q) || opt.keywords.includes(q)
      );
    }

    const sorted = [...neighborhoods].sort((a, b) => a.localeCompare(b));
    const mapped = sorted.map((name) => {
      const districts = neighborhoodDistricts?.get(name);
      const badge = districts
        ? Array.from(districts)
            .sort()
            .map((d) => `D${d}`)
            .join(", ")
        : "";
      return { value: name, label: name, badge };
    });

    if (!q) return mapped;
    // Prioritize prefix matches before substring matches
    const prefix = [];
    const substr = [];
    for (const item of mapped) {
      const lower = item.label.toLowerCase();
      if (lower.startsWith(q)) {
        prefix.push(item);
      } else if (lower.includes(q)) {
        substr.push(item);
      }
    }
    return [...prefix, ...substr];
  }, [mode, query, neighborhoods, neighborhoodDistricts]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, mode]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  const selectedValue =
    mode === "district" ? councilDistrict : neighborhood;
  const selectedLabel =
    mode === "district"
      ? councilDistrict
        ? `District ${councilDistrict}`
        : ""
      : neighborhood;

  const handleModeSwitch = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setQuery("");
    setOpen(false);
    // Clear previous mode's filter when switching lookup type
    if (councilDistrict || neighborhood) {
      onChangeArea({ councilDistrict: "", neighborhood: "" });
    }
  };

  const handleSelectOption = (val) => {
    setOpen(false);
    setQuery("");
    if (mode === "district") {
      onChangeArea({ councilDistrict: val, neighborhood: "" });
    } else {
      onChangeArea({ councilDistrict: "", neighborhood: val });
    }
  };

  const handleClear = (e) => {
    e?.stopPropagation();
    setQuery("");
    onChangeArea({ councilDistrict: "", neighborhood: "" });
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (options.length > 0) {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (options.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? options.length - 1 : prev - 1
        );
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && options[activeIndex]) {
        handleSelectOption(options[activeIndex].value);
      } else if (options.length > 0) {
        handleSelectOption(options[0].value);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  const hasSelection = Boolean(councilDistrict || neighborhood);

  return (
    <section className="filter-group" ref={rootRef}>
      <div className="filter-group__header">
        <h3 className="filter-group__title">Location</h3>
        {hasSelection && (
          <button
            type="button"
            className="text-reset-btn"
            onClick={handleClear}
          >
            Clear
          </button>
        )}
      </div>

      <div
        className="location-mode-tabs"
        role="tablist"
        aria-label="Choose location filter type"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "district"}
          className={`location-mode-tab ${
            mode === "district" ? "is-active" : ""
          }`}
          onClick={() => handleModeSwitch("district")}
        >
          Council district
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "neighborhood"}
          className={`location-mode-tab ${
            mode === "neighborhood" ? "is-active" : ""
          }`}
          onClick={() => handleModeSwitch("neighborhood")}
        >
          Neighborhood
        </button>
      </div>

      <div className={`multiselect ${open ? "is-open" : ""}`}>
        <div
          className="multiselect__control location-typeahead"
          onClick={() => {
            setOpen(true);
            inputRef.current?.focus();
          }}
        >
          <Search
            size={14}
            className="location-typeahead__icon"
            aria-hidden="true"
          />

          {selectedLabel && !open ? (
            <span className="area-nhood-selected" title={selectedLabel}>
              {selectedLabel}
            </span>
          ) : (
            <input
              ref={inputRef}
              type="text"
              className="multiselect__search"
              value={query}
              placeholder={
                selectedLabel ||
                (mode === "district"
                  ? "Type or pick a council district (1–7)…"
                  : "Type to look up a neighborhood…")
              }
              aria-label={
                mode === "district"
                  ? "Look up Council District"
                  : "Look up Neighborhood"
              }
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onKeyDown={handleKeyDown}
              autoComplete="off"
            />
          )}

          <div className="multiselect__indicators">
            {(selectedValue || query) && (
              <button
                type="button"
                className="multiselect__clear"
                onClick={handleClear}
                title="Clear location filter"
                aria-label="Clear location filter"
              >
                <X size={14} />
              </button>
            )}
            <ChevronDown size={15} className="multiselect__chevron" />
          </div>
        </div>

        {open && (
          <ul className="multiselect__menu" role="listbox">
            {options.length === 0 ? (
              <li className="multiselect__empty">
                No matching{" "}
                {mode === "district" ? "council districts" : "neighborhoods"}
              </li>
            ) : (
              options.map((opt, idx) => {
                const isSelected = selectedValue === opt.value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    className={`multiselect__option ${
                      isSelected ? "is-selected" : ""
                    } ${isHighlighted ? "is-highlighted" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectOption(opt.value);
                    }}
                  >
                    <span className="area-nhood-option-name">{opt.label}</span>
                    <span className="area-nhood-option-meta">
                      {opt.badge && (
                        <span className="district-pill">{opt.badge}</span>
                      )}
                      {isSelected && (
                        <Check size={14} className="multiselect__check" />
                      )}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
    </section>
  );
};

export default AreaFilter;
