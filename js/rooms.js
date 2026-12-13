// ============================================================
// UM Digos College — Official Rooms & Campus Facilities Directory
// Used for typable autocomplete suggestions across report & edit forms
// ============================================================
(function (global) {
  "use strict";

  function generateRoomRange(prefix, count, buildingLabel) {
    const list = [];
    for (let i = 1; i <= count; i++) {
      const code = `${prefix}${i}`;
      list.push({
        value: code,
        label: code,
        category: buildingLabel,
        type: "classroom",
        keywords: `${code.toLowerCase()} ${prefix.toLowerCase()}-${i} room ${code.toLowerCase()} ${buildingLabel.toLowerCase()}`
      });
    }
    return list;
  }

  const CLASSROOMS = [
    ...generateRoomRange("A", 20, "Building A (A1–A20)"),
    ...generateRoomRange("B", 20, "Building B (B1–B20)"),
    ...generateRoomRange("C", 20, "Building C (C1–C20)"),
    ...generateRoomRange("D", 20, "Building D (D1–D20)")
  ];

  const FACILITIES = [
    // Laboratories & Academic Rooms
    {
      value: "Automotive Laboratory",
      label: "Automotive Laboratory",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "auto lab automotive laboratory building d shop mechanical"
    },
    {
      value: "AVR",
      label: "AVR (Audio-Visual Room)",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "avr audio visual room presentation hall building b"
    },
    {
      value: "LRC",
      label: "LRC (Learning Resource Center / Library)",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "lrc learning resource center library reading room building c"
    },
    {
      value: "Masscom Lab",
      label: "Masscom Lab",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "masscom lab mass communication studio media building c"
    },
    {
      value: "OPL",
      label: "OPL (Open Programming Laboratory)",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "opl open programming laboratory computer lab it lab pc building b"
    },
    {
      value: "Purposive Comm. Lab",
      label: "Purposive Comm. Lab",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "purposive comm lab communication speech laboratory building c"
    },
    {
      value: "Science Laboratory",
      label: "Science Laboratory",
      category: "Laboratories & Academic Rooms",
      type: "facility",
      keywords: "science laboratory chem bio physics lab building d"
    },

    // Administrative & Faculty Offices
    {
      value: "Accreditation Room",
      label: "Accreditation Room",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "accreditation room quality assurance office building b"
    },
    {
      value: "Cashier",
      label: "Cashier",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "cashier payment tuition accounting window building a"
    },
    {
      value: "Clinic",
      label: "Clinic",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "clinic medical nurse health first aid building a"
    },
    {
      value: "Dean's Office",
      label: "Dean's Office",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "dean office deans office academic head building a"
    },
    {
      value: "Director's Office",
      label: "Director's Office",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "director office directors office administration building a"
    },
    {
      value: "Faculty Room",
      label: "Faculty Room",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "faculty room teachers lounge instructors office building a"
    },
    {
      value: "PPMGS",
      label: "PPMGS (Physical Plant & Maintenance)",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "ppmgs physical plant maintenance general services building a"
    },
    {
      value: "SAO",
      label: "SAO (Student Accounting Office)",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "sao student accounting office finance assessment building a"
    },
    {
      value: "SSO",
      label: "SSO (Student Services Office)",
      category: "Administrative & Faculty Offices",
      type: "facility",
      keywords: "sso student services office affairs guidance building a"
    },

    // Campus Facilities & Utilities
    {
      value: "Bookstore",
      label: "Bookstore",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "bookstore uniform supplies books shop building a"
    },
    {
      value: "Canteen",
      label: "Canteen",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "canteen cafeteria food court dining campus grounds"
    },
    {
      value: "Chapel",
      label: "Chapel",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "chapel prayer room church campus grounds"
    },
    {
      value: "Common CR (Male / Female)",
      label: "Common CR (Male / Female)",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "common cr comfort room restroom toilet washroom male female building b c"
    },
    {
      value: "Gymnasium",
      label: "Gymnasium",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "gymnasium gym court sports events pe campus grounds"
    },
    {
      value: "Stockroom",
      label: "Stockroom",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "stockroom storage supply room equipment building d"
    },
    {
      value: "Transformer Pad",
      label: "Transformer Pad",
      category: "Campus Facilities & Utilities",
      type: "facility",
      keywords: "transformer pad electrical power utility main campus grounds"
    }
  ];

  const ALL_LOCATIONS = [...FACILITIES, ...CLASSROOMS];

  // Lookup map (lowercase value -> canonical display value)
  const CANONICAL_MAP = new Map();
  ALL_LOCATIONS.forEach(item => {
    CANONICAL_MAP.set(item.value.toLowerCase(), item.value);
  });

  function normalizeRoomValue(raw) {
    if (!raw) return "";
    const trimmed = String(raw).trim().replace(/\s+/g, " ");
    if (!trimmed) return "";

    // Match A1-A20, B1-B20, C1-C20, D1-D20 even if typed with hyphen/space like "b-15" or "b 15"
    const roomMatch = trimmed.match(/^([a-dA-D])[-\s]?([1-9]|1[0-9]|20)$/);
    if (roomMatch) {
      return `${roomMatch[1].toUpperCase()}${roomMatch[2]}`;
    }

    // Match official facility names case-insensitively
    const canonical = CANONICAL_MAP.get(trimmed.toLowerCase());
    if (canonical) return canonical;

    return trimmed;
  }

  function searchRooms(query, limit = 14) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) {
      // Default suggestions when focused with empty input: popular facilities + sample rooms
      const featuredFacilities = FACILITIES.slice(0, 6);
      const sampleRooms = [
        CLASSROOMS[0],  // A1
        CLASSROOMS[20], // B1
        CLASSROOMS[40], // C1
        CLASSROOMS[60]  // D1
      ];
      return [...featuredFacilities, ...sampleRooms].slice(0, limit);
    }

    const compactQ = q.replace(/[-\s]/g, "");
    const prefixMatches = [];
    const containsMatches = [];

    for (const item of ALL_LOCATIONS) {
      const valLower = item.value.toLowerCase();
      const labelLower = item.label.toLowerCase();
      const compactVal = valLower.replace(/[-\s]/g, "");

      if (valLower.startsWith(q) || compactVal.startsWith(compactQ) || labelLower.startsWith(q)) {
        prefixMatches.push(item);
      } else if (
        valLower.includes(q) ||
        labelLower.includes(q) ||
        item.keywords.includes(q) ||
        (compactQ.length >= 2 && item.keywords.replace(/[-\s]/g, "").includes(compactQ))
      ) {
        containsMatches.push(item);
      }
    }

    return [...prefixMatches, ...containsMatches].slice(0, limit);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function highlightMatch(text, query) {
    const safeText = escapeHtml(text);
    const q = String(query || "").trim();
    if (!q) return safeText;
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedQ})`, "ig");
    return safeText.replace(regex, "<mark>$1</mark>");
  }

  function attachRoomAutocomplete(inputEl, options = {}) {
    if (!inputEl) return null;

    let listEl = options.listEl || null;
    if (!listEl) {
      listEl = document.createElement("div");
      listEl.className = "room-suggestions";
      listEl.setAttribute("role", "listbox");
      listEl.hidden = true;
      inputEl.parentNode.appendChild(listEl);
    }

    let currentItems = [];
    let activeIndex = -1;

    function closeList() {
      listEl.hidden = true;
      inputEl.setAttribute("aria-expanded", "false");
      activeIndex = -1;
    }

    function selectItem(item) {
      if (!item) return;
      inputEl.value = item.value;
      closeList();
      inputEl.dispatchEvent(new Event("change", { bubbles: true }));
      if (typeof options.onSelect === "function") {
        options.onSelect(item);
      }
    }

    function updateActiveHighlight() {
      const optionEls = listEl.querySelectorAll(".room-suggestion-item");
      optionEls.forEach((el, idx) => {
        const isActive = idx === activeIndex;
        el.classList.toggle("active", isActive);
        el.setAttribute("aria-selected", isActive ? "true" : "false");
        if (isActive) {
          el.scrollIntoView({ block: "nearest" });
        }
      });
    }

    function renderSuggestions() {
      const query = inputEl.value;
      currentItems = searchRooms(query, options.limit || 14);
      activeIndex = -1;

      if (currentItems.length === 0) {
        listEl.innerHTML = `<div class="room-suggestion-empty">No matching room or facility — your typed location will be used as entered.</div>`;
        listEl.hidden = false;
        inputEl.setAttribute("aria-expanded", "true");
        return;
      }

      listEl.innerHTML = currentItems
        .map((item, index) => {
          const badgeClass = item.type === "classroom" ? "room-badge-room" : "room-badge-facility";
          return `
            <button
              type="button"
              class="room-suggestion-item"
              role="option"
              aria-selected="false"
              data-index="${index}"
            >
              <span class="room-suggestion-main">${highlightMatch(item.label, query)}</span>
              <span class="room-suggestion-meta ${badgeClass}">${escapeHtml(item.category)}</span>
            </button>
          `;
        })
        .join("");

      listEl.querySelectorAll(".room-suggestion-item").forEach(btn => {
        btn.addEventListener("mousedown", (e) => {
          // mousedown fires before input blur so selection never gets cancelled
          e.preventDefault();
          const idx = parseInt(btn.dataset.index, 10);
          selectItem(currentItems[idx]);
        });
      });

      listEl.hidden = false;
      inputEl.setAttribute("aria-expanded", "true");
    }

    inputEl.addEventListener("focus", renderSuggestions);
    inputEl.addEventListener("input", renderSuggestions);

    inputEl.addEventListener("keydown", (e) => {
      if (listEl.hidden) {
        if (e.key === "ArrowDown") {
          renderSuggestions();
          e.preventDefault();
        }
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (currentItems.length > 0) {
          activeIndex = (activeIndex + 1) % currentItems.length;
          updateActiveHighlight();
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (currentItems.length > 0) {
          activeIndex = (activeIndex - 1 + currentItems.length) % currentItems.length;
          updateActiveHighlight();
        }
      } else if (e.key === "Enter" && activeIndex >= 0 && currentItems[activeIndex]) {
        e.preventDefault();
        selectItem(currentItems[activeIndex]);
      } else if (e.key === "Escape") {
        closeList();
      }
    });

    inputEl.addEventListener("blur", () => {
      inputEl.value = normalizeRoomValue(inputEl.value);
      setTimeout(closeList, 120);
    });

    document.addEventListener("click", (e) => {
      if (!inputEl.contains(e.target) && !listEl.contains(e.target)) {
        closeList();
      }
    });

    return {
      refresh: renderSuggestions,
      close: closeList
    };
  }

  global.UMRFR_ROOMS = {
    CLASSROOMS,
    FACILITIES,
    ALL_LOCATIONS,
    normalizeRoomValue,
    searchRooms,
    attachRoomAutocomplete
  };
})(window);
