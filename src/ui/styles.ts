export const PAGE_OVERLAY_CSS = `
  .ff-card-dimmed {
    opacity: 0.2 !important;
    filter: grayscale(90%) !important;
    transition: opacity 0.15s ease !important;
  }
  .ff-card-dimmed:hover {
    opacity: 0.3 !important;
    filter: grayscale(88%) !important;
  }
  .ff-card-hidden {
    display: none !important;
  }

  .ff-badge-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 6px;
    margin-bottom: 2px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.2;
    pointer-events: auto;
  }

  .ff-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.01em;
    border: 1px solid transparent;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ff-badge--loading {
    background: #f3f4f6;
    color: #6b7280;
    border-color: #e5e7eb;
  }

  .ff-badge--natural {
    background: #ecfdf5;
    color: #065f46;
    border-color: #a7f3d0;
  }

  .ff-badge--semi_synthetic {
    background: #eff6ff;
    color: #1e40af;
    border-color: #bfdbfe;
  }

  .ff-badge--synthetic {
    background: #fef2f2;
    color: #991b1b;
    border-color: #fecaca;
  }

  .ff-badge--unknown {
    background: #f9fafb;
    color: #6b7280;
    border-color: #e5e7eb;
  }

  .ff-badge--lining {
    background: #fffbeb;
    color: #92400e;
    border-color: #fde68a;
    font-weight: 500;
    font-size: 10px;
  }
`;

export const PANEL_SHADOW_CSS = `
  :host {
    all: initial;
    position: fixed;
    right: 18px;
    bottom: 18px;
    z-index: 2147483640;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #111827;
  }

  * {
    box-sizing: border-box;
  }

  .panel {
    width: 312px;
    background: rgba(255, 255, 255, 0.96);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(17, 24, 39, 0.12);
    border-radius: 14px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
    overflow: hidden;
    font-size: 12px;
  }

  .panel.collapsed {
    width: auto;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 12px;
    background: #111827;
    color: #ffffff;
    cursor: pointer;
    user-select: none;
  }

  .header-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 13px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #34d399;
    flex-shrink: 0;
  }

  .status-dot.paused {
    background: #9ca3af;
  }

  .status-dot.loading {
    background: #fbbf24;
    animation: pulse 1.2s infinite ease-in-out;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.35; }
  }

  .header-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 11px;
    color: #d1d5db;
  }

  .chevron {
    font-size: 11px;
    opacity: 0.8;
  }

  .body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 11px;
    max-height: 75vh;
    overflow-y: auto;
  }

  .panel.collapsed .body {
    display: none;
  }

  .section-label {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #6b7280;
    margin-bottom: 5px;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .presets {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 5px;
  }

  button.btn {
    border: 1px solid #d1d5db;
    background: #ffffff;
    color: #111827;
    border-radius: 8px;
    padding: 5px 7px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  button.btn:hover {
    border-color: #111827;
  }

  button.btn.active {
    background: #111827;
    color: #ffffff;
    border-color: #111827;
  }

  .cat-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }

  .cat-pill {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 7px 4px;
    border-radius: 9px;
    border: 1.5px solid #e5e7eb;
    background: #f9fafb;
    color: #6b7280;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .cat-pill.on-natural {
    background: #ecfdf5;
    border-color: #10b981;
    color: #065f46;
  }

  .cat-pill.on-semi_synthetic {
    background: #eff6ff;
    border-color: #3b82f6;
    color: #1e40af;
  }

  .cat-pill.on-synthetic {
    background: #fef2f2;
    border-color: #ef4444;
    color: #991b1b;
  }

  .toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 3px 0;
    cursor: pointer;
  }

  .toggle-row input[type="checkbox"] {
    accent-color: #111827;
    width: 15px;
    height: 15px;
    cursor: pointer;
  }

  .toggle-hint {
    font-size: 10px;
    color: #6b7280;
    display: block;
  }

  select {
    border: 1px solid #d1d5db;
    border-radius: 7px;
    padding: 3px 6px;
    font-size: 11px;
    background: #ffffff;
    color: #111827;
  }

  .segmented {
    display: inline-flex;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    overflow: hidden;
  }

  .segmented button {
    border: none;
    background: #ffffff;
    color: #4b5563;
    padding: 4px 10px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }

  .segmented button.active {
    background: #111827;
    color: #ffffff;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .chip {
    padding: 3px 8px;
    border-radius: 999px;
    border: 1px solid #d1d5db;
    background: #ffffff;
    color: #374151;
    font-size: 11px;
    cursor: pointer;
    user-select: none;
  }

  .chip.include {
    background: #ecfdf5;
    border-color: #10b981;
    color: #065f46;
    font-weight: 600;
  }

  .chip.exclude {
    background: #fef2f2;
    border-color: #ef4444;
    color: #991b1b;
    font-weight: 600;
    text-decoration: line-through;
  }

  .divider {
    height: 1px;
    background: #e5e7eb;
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: #6b7280;
  }

  .link-btn {
    background: none;
    border: none;
    color: #4b5563;
    font-size: 11px;
    text-decoration: underline;
    cursor: pointer;
    padding: 0;
  }

  .link-btn:hover {
    color: #111827;
  }

  details summary {
    cursor: pointer;
    font-size: 11px;
    font-weight: 600;
    color: #374151;
    user-select: none;
  }

  details .chips {
    margin-top: 7px;
  }
`;
