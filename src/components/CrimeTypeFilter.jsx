import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { CATEGORIES_BY_AREA, CRIME_AREAS } from "../data/arrestCodes";

const MultiSelectDropdown = ({ area, options, selected, onChange }) => {
  const [open, setOpen] = useState(false);
  const [filterText, setFilterText] = useState("");
  const rootRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setFilterText("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filteredOptions = filterText.trim()
    ? options.filter((opt) =>
        opt.toLowerCase().includes(filterText.trim().toLowerCase())
      )
    : options;

  const toggleOption = (category) => {
    if (selected.includes(category)) {
      onChange(selected.filter((c) => c !== category));
    } else {
      onChange([...selected, category]);
    }
  };

  const removeTag = (e, category) => {
    e.stopPropagation();
    onChange(selected.filter((c) => c !== category));
  };

  const clearAll = (e) => {
    e.stopPropagation();
    onChange([]);
    setFilterText("");
  };

  return (
    <div className={`multiselect ${open ? "is-open" : ""}`} ref={rootRef}>
      <div
        className="multiselect__control"
        onClick={() => {
          setOpen(true);
          inputRef.current?.focus();
        }}
      >
        <div className="multiselect__tags">
          {selected.map((cat) => (
            <span key={cat} className="multiselect__tag">
              <span className="multiselect__tag-text">{cat}</span>
              <button
                type="button"
                className="multiselect__tag-remove"
                onClick={(e) => removeTag(e, cat)}
                aria-label={`Remove ${cat}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            type="text"
            className="multiselect__search"
            value={filterText}
            placeholder={selected.length === 0 ? `${area} crimes` : ""}
            aria-label={`Filter ${area} crime categories`}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setFilterText(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
                setFilterText("");
              } else if (
                e.key === "Backspace" &&
                filterText === "" &&
                selected.length > 0
              ) {
                onChange(selected.slice(0, -1));
              }
            }}
          />
        </div>
        <div className="multiselect__indicators">
          {selected.length > 0 && (
            <button
              type="button"
              className="multiselect__clear"
              onClick={clearAll}
              title={`Clear ${area} filters`}
              aria-label={`Clear ${area} filters`}
            >
              <X size={14} />
            </button>
          )}
          <ChevronDown size={15} className="multiselect__chevron" />
        </div>
      </div>

      {open && (
        <ul className="multiselect__menu" role="listbox" aria-multiselectable="true">
          {filteredOptions.length === 0 ? (
            <li className="multiselect__empty">No matching categories</li>
          ) : (
            filteredOptions.map((cat) => {
              const isSelected = selected.includes(cat);
              return (
                <li
                  key={cat}
                  role="option"
                  aria-selected={isSelected}
                  className={`multiselect__option ${
                    isSelected ? "is-selected" : ""
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    toggleOption(cat);
                  }}
                >
                  <span>{cat}</span>
                  {isSelected && <Check size={14} className="multiselect__check" />}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
};

const CrimeTypeFilter = ({ crimeTypes, setCrimeTypes }) => {
  const hasAnySelection = CRIME_AREAS.some(
    (area) => (crimeTypes[area] || []).length > 0
  );

  const handleAreaChange = (area, nextValues) => {
    setCrimeTypes((prev) => ({
      ...prev,
      [area]: nextValues,
    }));
  };

  const handleResetAll = () => {
    setCrimeTypes({
      Violent: [],
      Property: [],
      Other: [],
    });
  };

  return (
    <section className="filter-group">
      <div className="filter-group__header">
        <h3 className="filter-group__title">Change crime types</h3>
        {hasAnySelection && (
          <button
            type="button"
            className="text-reset-btn"
            onClick={handleResetAll}
          >
            Clear all
          </button>
        )}
      </div>

      <div className="crime-type-rows">
        {CRIME_AREAS.map((area) => (
          <div className="crime-type-row" key={area}>
            <span className="crime-type-row__label">{area}</span>
            <MultiSelectDropdown
              area={area}
              options={CATEGORIES_BY_AREA[area]}
              selected={crimeTypes[area] || []}
              onChange={(vals) => handleAreaChange(area, vals)}
            />
          </div>
        ))}
      </div>
    </section>
  );
};

export default CrimeTypeFilter;
