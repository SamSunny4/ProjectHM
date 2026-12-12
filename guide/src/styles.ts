export const GUIDE_STYLES = `
.riq-guide {
  width: min(100%, 980px);
  margin: 0 auto;
  padding: 0 0 36px;
  color: var(--text, #f5f8ff);
  font-family: 'Manrope Variable', 'Noto Sans Malayalam Variable', system-ui, sans-serif;
}

.riq-guide * {
  box-sizing: border-box;
}

.riq-guide-hero {
  position: relative;
  min-height: 250px;
  border-radius: 0 0 26px 26px;
  overflow: hidden;
  border-bottom: 1px solid rgba(105, 222, 245, 0.22);
  background: #0a1226;
}

@media (min-width: 760px) {
  .riq-guide {
    padding: 18px 20px 44px;
  }
  .riq-guide-hero {
    border-radius: 26px;
    border: 1px solid rgba(105, 222, 245, 0.22);
    min-height: 290px;
  }
}

.riq-guide-hero-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.riq-guide-hero-scrim {
  position: relative;
  z-index: 1;
  min-height: inherit;
  padding: 16px 18px 22px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(
    180deg,
    rgba(7, 12, 26, 0.72) 0%,
    rgba(7, 12, 26, 0.28) 40%,
    rgba(8, 13, 28, 0.96) 100%
  );
}

.riq-guide-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.riq-guide-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(11, 18, 36, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.28);
  backdrop-filter: blur(10px);
  font-size: 12px;
  font-weight: 700;
  color: var(--text, #f5f8ff);
}

.riq-guide-pill--ai {
  border-color: rgba(130, 104, 255, 0.65);
  background: rgba(34, 24, 72, 0.86);
  color: #d7ccff;
}

.riq-guide-hero-text h1 {
  margin: 8px 0 4px;
  font-size: clamp(24px, 4.5vw, 34px);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.03em;
}

.riq-guide-location {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--cyan, #69def5);
  font-weight: 600;
  margin-bottom: 6px;
}

.riq-guide-summary {
  margin: 0;
  font-size: 14px;
  color: #dbe6fa;
  max-width: 62ch;
}

.riq-guide-body {
  padding: 16px 14px 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

@media (min-width: 760px) {
  .riq-guide-body {
    padding: 18px 0 0;
  }
}

/* Audio Player Card */
.riq-player-card {
  border-radius: 20px;
  background: linear-gradient(150deg, rgba(20, 31, 56, 0.96), rgba(12, 19, 36, 0.98));
  border: 1px solid rgba(105, 222, 245, 0.26);
  box-shadow: 0 14px 36px rgba(2, 6, 23, 0.6);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.riq-player-top {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.riq-play-btn {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid rgba(184, 173, 255, 0.55);
  background: linear-gradient(135deg, #8268ff, #5b3ef0);
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 26px rgba(130, 104, 255, 0.45);
  cursor: pointer;
}

.riq-play-btn:hover {
  filter: brightness(1.09);
}

.riq-track-meta {
  flex: 1;
  min-width: 170px;
}

.riq-track-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: var(--text, #f5f8ff);
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.riq-wave-icon {
  flex-shrink: 0;
}

.riq-track-credit {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--muted, #afbdd4);
}

.riq-track-credit--ai {
  color: #cbbdff;
  font-weight: 600;
}

.riq-lang-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 12px;
  background: rgba(9, 15, 30, 0.9);
  border: 1px solid var(--line, #2b3952);
  gap: 4px;
}

.riq-lang-btn {
  min-height: 38px;
  padding: 6px 12px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: var(--muted, #afbdd4);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.riq-lang-btn[aria-pressed='true'] {
  background: linear-gradient(135deg, #7459f7, #543cdb);
  color: #ffffff;
}

.riq-scrubber-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.riq-range {
  flex: 1;
  accent-color: #8268ff;
  height: 6px;
  cursor: pointer;
}

.riq-time {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--muted, #afbdd4);
  min-width: 82px;
  text-align: right;
}

.riq-error-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(74, 42, 22, 0.72);
  border: 1px solid rgba(255, 202, 101, 0.5);
  color: #ffe4a3;
  font-size: 13px;
}

.riq-retry-btn {
  min-height: 36px;
  padding: 6px 14px;
  border-radius: 10px;
  border: 1px solid #ffca65;
  background: rgba(255, 202, 101, 0.16);
  color: #fff3d1;
  font-weight: 700;
  cursor: pointer;
}

/* Transcript */
.riq-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.riq-section-head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
}

.riq-section-head span {
  font-size: 12px;
  color: var(--muted, #afbdd4);
}

.riq-transcript-card {
  border-radius: 18px;
  background: var(--panel, #121d31);
  border: 1px solid var(--line, #2b3952);
  padding: 16px;
}

.riq-transcript-text {
  margin: 0;
  font-size: 16px;
  line-height: 1.7;
  color: #eef4ff;
}

.riq-transcript-text[lang='ml'] {
  line-height: 1.95;
  font-size: 16.5px;
}

/* Through Time Visual Cards */
.riq-cards-grid {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(190px, 68%);
  gap: 12px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
}

@media (min-width: 720px) {
  .riq-cards-grid {
    grid-auto-flow: row;
    grid-auto-columns: unset;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    overflow-x: visible;
  }
}

.riq-story-card {
  scroll-snap-align: start;
  border-radius: 16px;
  overflow: hidden;
  background: var(--panel, #121d31);
  border: 1px solid var(--line, #2b3952);
  display: flex;
  flex-direction: column;
}

.riq-story-art {
  height: 92px;
  background: #0d1629;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.riq-story-art svg {
  width: 100%;
  height: 100%;
}

.riq-story-copy {
  padding: 11px 12px;
}

.riq-story-year {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.riq-story-title {
  margin: 3px 0 4px;
  font-size: 14px;
  font-weight: 800;
}

.riq-story-caption {
  margin: 0;
  font-size: 12.5px;
  color: var(--muted, #afbdd4);
}

/* About + Fact */
.riq-info-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

@media (min-width: 760px) {
  .riq-info-grid {
    grid-template-columns: 1.25fr 1fr;
  }
}

.riq-about-card {
  border-radius: 18px;
  background: var(--panel, #121d31);
  border: 1px solid var(--line, #2b3952);
  padding: 16px;
  display: flex;
  gap: 14px;
  align-items: stretch;
  justify-content: space-between;
}

.riq-about-copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.riq-about-thumb {
  width: 84px;
  height: auto;
  min-height: 84px;
  object-fit: cover;
  border-radius: 12px;
  border: 1px solid rgba(105, 222, 245, 0.25);
  flex-shrink: 0;
  display: none;
}

@media (min-width: 360px) {
  .riq-about-thumb {
    display: block;
  }
}

@media (min-width: 560px) {
  .riq-about-thumb {
    width: 112px;
  }
}

.riq-about-card p {
  margin: 0;
  font-size: 14px;
  color: #d6e2f7;
  line-height: 1.65;
}

.riq-source-link {
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--cyan, #69def5);
  text-decoration: none;
}

.riq-fact-card {
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(46, 33, 98, 0.72), rgba(18, 29, 53, 0.94));
  border: 1px solid rgba(130, 104, 255, 0.45);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.riq-fact-label {
  font-size: 13px;
  font-weight: 800;
  color: #cbbdff;
}

.riq-fact-card p {
  margin: 0;
  font-size: 14px;
  color: #edf2ff;
  line-height: 1.65;
}

/* Walking Route Footer & Next Stop */
.riq-route-bar {
  border-radius: 20px;
  background: rgba(14, 22, 42, 0.96);
  border: 1px solid var(--line, #2b3952);
  padding: 14px 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.riq-stepper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.riq-step-dot {
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--line, #2b3952);
  background: rgba(25, 37, 60, 0.6);
  color: var(--muted, #afbdd4);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.riq-step-dot--active {
  border-color: var(--violet, #8268ff);
  background: rgba(130, 104, 255, 0.25);
  color: #ffffff;
}

.riq-next-btn {
  min-height: 46px;
  padding: 8px 16px;
  border-radius: 14px;
  border: 1px solid rgba(130, 104, 255, 0.65);
  background: linear-gradient(135deg, #7459f7, #543cdb);
  color: #ffffff;
  font-weight: 750;
  font-size: 14px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.riq-next-btn:hover {
  filter: brightness(1.08);
}

.riq-next-sub {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: #ddd6fe;
  text-align: left;
}
`
