export const PANEL_CSS = `
  #icloud-email-auto-panel {
    position: fixed;
    top: 120px;
    right: 24px;
    z-index: 99999;
    width: 340px;
    background: linear-gradient(160deg, #0a1d3a 0%, #102c5c 100%);
    color: #f2f6ff;
    border-radius: 14px;
    box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);
    font-family: "Avenir Next", "Segoe UI", sans-serif;
    border: 1px solid rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .icloud-email-auto-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    cursor: grab;
    background: rgba(15, 49, 105, 0.85);
  }
  .icloud-email-auto-title {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.6px;
    text-transform: uppercase;
  }
  .icloud-email-auto-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .icloud-email-auto-lang {
    display: flex;
    gap: 6px;
  }
  .icloud-email-auto-lang button {
    border: none;
    background: rgba(255, 255, 255, 0.12);
    color: #f2f6ff;
    border-radius: 6px;
    padding: 4px 6px;
    font-size: 11px;
    cursor: pointer;
  }
  .icloud-email-auto-lang button.active {
    background: #f0b429;
    color: #0b1d3a;
    font-weight: 700;
  }
  .icloud-email-auto-toggle {
    border: none;
    background: rgba(0, 0, 0, 0.35);
    color: #f2f6ff;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    cursor: pointer;
  }
  .icloud-email-auto-body {
    padding: 14px;
    display: block;
  }
  .icloud-email-auto-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    flex-wrap: wrap;
  }
  .icloud-email-auto-row label {
    font-size: 12px;
    color: #c7d6ff;
  }
  .icloud-email-auto-input {
    flex: 1;
    min-width: 60px;
    padding: 7px 9px;
    border-radius: 8px;
    border: none;
    outline: none;
  }
  .icloud-email-auto-input.start,
  .icloud-email-auto-input.end {
    width: 70px;
    flex: 0 0 auto;
  }
  .icloud-email-auto-sep {
    color: #bcd3ff;
    font-size: 12px;
  }
  .icloud-email-auto-row button {
    border: none;
    border-radius: 8px;
    padding: 8px 10px;
    background: #2c6bed;
    color: white;
    font-size: 12px;
    cursor: pointer;
  }
  .icloud-email-auto-row button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .icloud-email-auto-file {
    font-size: 11px;
    color: #bcd3ff;
    flex: 1;
    min-width: 120px;
  }
  .icloud-email-auto-status {
    font-size: 12px;
    margin-bottom: 8px;
    color: #bcd3ff;
  }
  .icloud-email-auto-log {
    max-height: 200px;
    overflow: auto;
    font-size: 11px;
    background: rgba(255, 255, 255, 0.08);
    padding: 8px;
    border-radius: 8px;
  }
  .icloud-email-auto-log-row {
    margin-bottom: 6px;
    word-break: break-all;
  }
`;
