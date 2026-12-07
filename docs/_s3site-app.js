const icons = {
  spark: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2.8c.5 4.8 2.4 6.7 7.2 7.2-4.8.5-6.7 2.4-7.2 7.2-.5-4.8-2.4-6.7-7.2-7.2 4.8-.5 6.7-2.4 7.2-7.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M19 16.5c.2 1.7.9 2.4 2.6 2.6-1.7.2-2.4.9-2.6 2.6-.2-1.7-.9-2.4-2.6-2.6 1.7-.2 2.4-.9 2.6-2.6Z" fill="currentColor"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.4" stroke="currentColor" stroke-width="1.4"/><path d="M5.5 20c.7-4.1 3-6.2 6.5-6.2s5.8 2.1 6.5 6.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  team: `<svg viewBox="0 0 24 24" fill="none"><circle cx="8.1" cy="8.7" r="2.8" stroke="currentColor" stroke-width="1.4"/><circle cx="16.4" cy="9.4" r="2.2" stroke="currentColor" stroke-width="1.4"/><path d="M2.8 19c.5-3.7 2.3-5.5 5.4-5.5s4.9 1.8 5.4 5.5M14 14.4c2.6-.5 4.5 1 5.1 4.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4.5 14.5v4.2c0 .8.6 1.3 1.3 1.3h12.4c.7 0 1.3-.5 1.3-1.3v-4.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  award: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="9" r="5" stroke="currentColor" stroke-width="1.4"/><path d="m8.5 13-1 8L12 18.7 16.5 21l-1-8M10 9l1.3 1.3L14 7.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" fill="none"><path d="M6 21V4m0 0c4-2 7.8 2 12 0v9c-4.2 2-8-2-12 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none"><path d="M19.2 10.2c0 4.7-7.2 10-7.2 10s-7.2-5.3-7.2-10a7.2 7.2 0 0 1 14.4 0Z" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="10" r="2.4" stroke="currentColor" stroke-width="1.4"/></svg>`,
  life: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.4"/><path d="m6.5 6.5 3.4 3.4m4.2 4.2 3.4 3.4m0-11-3.4 3.4m-4.2 4.2-3.4 3.4" stroke="currentColor" stroke-width="1.4"/></svg>`
};

const arrowIcon = `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 15 15 5M7 5h8v8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const state = {
  content: null,
  introOpen: true,
  selectedResult: 0,
  searchResults: [],
  toastTimer: null,
  syncTimer: null,
  syncBusy: false,
  statusTimer: null,
  currentDetailType: "",
  currentDetailId: ""
};

const elements = {
  intro: document.querySelector("#intro"),
  siteShell: document.querySelector("#site-shell"),
  enterSite: document.querySelector("#enter-site"),
  scrollCue: document.querySelector("#scroll-cue"),
  landingEyebrow: document.querySelector("#landing-eyebrow"),
  landingTitle: document.querySelector("#landing-title"),
  landingAccent: document.querySelector("#landing-accent"),
  landingDate: document.querySelector("#landing-date"),
  introPhoto: document.querySelector("#intro-photo"),
  prefaceLead: document.querySelector("#preface-lead"),
  prefaceAudience: document.querySelector("#preface-audience"),
  prefaceCopy: document.querySelector("#preface-copy"),
  enterLabel: document.querySelector("#enter-label"),
  scrollLabel: document.querySelector("#scroll-label"),
  announcement: document.querySelector("#announcement-text"),
  updatedDate: document.querySelector("#updated-date"),
  registrationLink: document.querySelector("#registration-link"),
  footerRegistrationLink: document.querySelector("#footer-registration-link"),
  journeyRail: document.querySelector("#journey-rail"),
  trackTitle: document.querySelector("#track-title"),
  trackIntro: document.querySelector("#track-intro"),
  trackGrid: document.querySelector("#track-grid"),
  guideGrid: document.querySelector("#guide-grid"),
  campusEvents: document.querySelector("#campus-events"),
  campusNote: document.querySelector("#campus-note"),
  awardsTitle: document.querySelector("#awards-title"),
  awardsPool: document.querySelector("#awards-pool"),
  awardsMain: document.querySelector("#awards-main"),
  specialAwardsList: document.querySelector("#special-awards-list"),
  campusAwardsList: document.querySelector("#campus-awards-list"),
  awardBenefits: document.querySelector("#award-benefits"),
  awardsNote: document.querySelector("#awards-note"),
  contactBackground: document.querySelector("#contact-background"),
  faqList: document.querySelector("#faq-list"),
  footerSlogan: document.querySelector("#footer-slogan"),
  footerNote: document.querySelector("#footer-note"),
  officialAssistantButton: document.querySelector("#official-assistant-button"),
  contactAssistantImage: document.querySelector("#contact-assistant-image"),
  assistantDialog: document.querySelector("#assistant-dialog"),
  assistantClose: document.querySelector("#assistant-close"),
  assistantImage: document.querySelector("#assistant-image"),
  footerUpdated: document.querySelector("#footer-updated"),
  searchDialog: document.querySelector("#search-dialog"),
  commandInput: document.querySelector("#command-input"),
  commandResults: document.querySelector("#command-results"),
  commandClose: document.querySelector("#command-close"),
  supportDialog: document.querySelector("#support-dialog"),
  supportClose: document.querySelector("#support-close"),
  supportKicker: document.querySelector("#support-kicker"),
  supportTitle: document.querySelector("#support-title"),
  supportPlatformTitle: document.querySelector("#support-platform-title"),
  supportPlatformDesc: document.querySelector("#support-platform-desc"),
  supportPlatformAction: document.querySelector("#support-platform-action"),
  supportPlatformLink: document.querySelector("#support-platform-link"),
  supportTokenLink: document.querySelector("#support-token-link"),
  supportTokenTitle: document.querySelector("#support-token-title"),
  supportTokenDesc: document.querySelector("#support-token-desc"),
  supportTokenAction: document.querySelector("#support-token-action"),
  supportApiNote: document.querySelector("#support-api-note"),
  supportApiGrid: document.querySelector("#support-api-grid"),
  supportIpImage: document.querySelector("#support-ip-image"),
  supportIpTitle: document.querySelector("#support-ip-title"),
  supportIpDesc: document.querySelector("#support-ip-desc"),
  supportIpDownload: document.querySelector("#support-ip-download"),
  supportSkillTitle: document.querySelector("#support-skill-title"),
  supportSkillDesc: document.querySelector("#support-skill-desc"),
  supportSkillDownload: document.querySelector("#support-skill-download"),
  apiNoticeTitle: document.querySelector("#api-notice-title"),
  apiNoticeLead: document.querySelector("#api-notice-lead"),
  apiNoticeWarning: document.querySelector("#api-notice-warning"),
  apiNoticeCondition: document.querySelector("#api-notice-condition"),
  apiNoticeMeasures: document.querySelector("#api-notice-measures"),
  apiNoticeClosing: document.querySelector("#api-notice-closing"),
  detailDialog: document.querySelector("#detail-dialog"),
  detailClose: document.querySelector("#detail-close"),
  detailKicker: document.querySelector("#detail-kicker"),
  detailIndex: document.querySelector("#detail-index"),
  detailStatus: document.querySelector("#detail-status"),
  detailTitle: document.querySelector("#detail-title"),
  detailSummary: document.querySelector("#detail-summary"),
  detailContent: document.querySelector("#detail-content"),
  detailFooter: document.querySelector("#detail-footer"),
  toast: document.querySelector("#toast"),
  header: document.querySelector("#site-header"),
  mobileMenuButton: document.querySelector("#mobile-menu-button"),
  mobileMenu: document.querySelector("#mobile-menu"),
  searchTrigger: document.querySelector("#search-trigger"),
  faqSearchButton: document.querySelector("#faq-search-button")
};

function formatDate(value, compact = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  if (compact) {
    return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  })
    .format(date)
    .replaceAll("/", ".");
}

function setText(element, value) {
  if (element) element.textContent = value || "";
}

function appendFormattedText(element, text) {
  const source = String(text || "");
  const pattern = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let cursor = 0;
  for (const match of source.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) element.append(document.createTextNode(source.slice(cursor, index)));
    if (match[1]) {
      const strong = document.createElement("strong");
      strong.textContent = match[1];
      element.append(strong);
    } else {
      const link = document.createElement("a");
      link.href = match[3];
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = match[2];
      element.append(link);
    }
    cursor = index + match[0].length;
  }
  if (cursor < source.length) element.append(document.createTextNode(source.slice(cursor)));
}

function showToast(message) {
  const label = elements.toast.querySelector("span");
  setText(label, message);
  elements.toast.classList.add("is-visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2800);
}

function renderRichText(container, text) {
  container.replaceChildren();
  const lines = String(text || "").split(/\r?\n/);
  let activeList = null;
  let activeListType = "";

  const flushList = () => {
    activeList = null;
    activeListType = "";
  };

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const rawLine = lines[lineIndex];
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith("## ")) {
      flushList();
      const heading = document.createElement("h3");
      heading.textContent = line.slice(3);
      container.append(heading);
      continue;
    }

    if (
      line.startsWith("|") &&
      lines[lineIndex + 1]?.trim().match(/^\|[\s:|-]+\|$/)
    ) {
      flushList();
      const parseRow = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const wrapper = document.createElement("div");
      wrapper.className = "detail-table-wrap";
      const table = document.createElement("table");
      table.className = "detail-table";
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      const headers = parseRow(line);
      if (headers[0]?.includes("材料名称")) table.classList.add("submission-table");
      for (const text of headers) {
        const cell = document.createElement("th");
        cell.textContent = text;
        headRow.append(cell);
      }
      thead.append(headRow);
      const tbody = document.createElement("tbody");
      lineIndex += 2;
      while (lineIndex < lines.length && lines[lineIndex].trim().startsWith("|")) {
        const row = document.createElement("tr");
        parseRow(lines[lineIndex]).forEach((text, cellIndex) => {
          const cell = document.createElement("td");
          cell.textContent = text;
          cell.dataset.label = headers[cellIndex] || "";
          row.append(cell);
        });
        tbody.append(row);
        lineIndex += 1;
      }
      lineIndex -= 1;
      table.append(thead, tbody);
      wrapper.append(table);
      container.append(wrapper);
      continue;
    }

    const bulletMatch = line.match(/^[-•]\s+(.+)$/);
    const numberMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (bulletMatch || numberMatch) {
      const type = bulletMatch ? "ul" : "ol";
      if (!activeList || activeListType !== type) {
        activeList = document.createElement(type);
        activeListType = type;
        container.append(activeList);
      }
      const item = document.createElement("li");
      item.textContent = (bulletMatch || numberMatch)[1];
      activeList.append(item);
      continue;
    }

    flushList();
    const paragraph = document.createElement("p");
    appendFormattedText(paragraph, line);
    container.append(paragraph);
  }
}

function cloneIcon(name) {
  return icons[name] || icons.spark;
}

function updateRegistrationLinks(url, label = "报名入口") {
  const target = url || "#contact";
  for (const link of [elements.registrationLink, elements.footerRegistrationLink]) {
    link.href = target;
    link.textContent = label;
    if (/^https?:\/\//.test(target)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.removeAttribute("target");
      link.removeAttribute("rel");
    }
  }
}

function getPhaseStatus(phase, now = Date.now()) {
  const start = Date.parse(phase.startAt || "");
  const end = Date.parse(phase.endAt || "");
  const labels = phase.statusLabels || {};
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return {
      state: "upcoming",
      label: phase.status || labels.upcoming || ""
    };
  }
  if (now < start) {
    return { state: "upcoming", label: labels.upcoming || phase.status || "待开放" };
  }
  if (now < end) {
    return { state: "active", label: labels.active || "进行中" };
  }
  return { state: "ended", label: labels.ended || "已结束" };
}

function applyPhaseStatus(element, phase) {
  if (!element || !phase) return;
  const status = getPhaseStatus(phase);
  element.textContent = status.label;
  element.classList.remove("is-upcoming", "is-active", "is-ended");
  element.classList.add(`is-${status.state}`);
}

function renderLanding(content) {
  const { landing, meta } = content;
  setText(elements.landingEyebrow, landing.eyebrow);
  setText(elements.landingTitle, landing.title);
  setText(elements.landingAccent, landing.accent);
  setText(elements.landingDate, landing.dateLabel);
  setText(elements.prefaceLead, landing.prefaceLead);
  setText(elements.prefaceAudience, landing.prefaceAudience);
  setText(elements.enterLabel, landing.enterLabel);
  setText(elements.scrollLabel, landing.scrollLabel);
  const backgroundImage = String(landing.backgroundImage || "").trim();
  if (/^(https?:\/\/|\/)/i.test(backgroundImage)) {
    elements.introPhoto.style.backgroundImage = `url("${backgroundImage.replaceAll('"', "%22")}")`;
    elements.introPhoto.classList.add("is-visible");
  } else {
    elements.introPhoto.style.backgroundImage = "";
    elements.introPhoto.classList.remove("is-visible");
  }
  elements.prefaceCopy.replaceChildren();
  for (const paragraph of landing.preface || []) {
    const item = document.createElement("p");
    appendFormattedText(item, paragraph);
    elements.prefaceCopy.append(item);
  }
  updateRegistrationLinks(meta.registrationUrl, "报名入口");
  document.title = `${meta.title} ${meta.season} · ${meta.edition}`;
}

function createPhaseCard(phase) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "phase-card";
  card.dataset.detailType = "phase";
  card.dataset.detailId = phase.id;
  card.setAttribute("aria-label", `查看${phase.name}阶段详情`);

  const index = document.createElement("span");
  index.className = "phase-index";
  index.textContent = phase.index;

  const titleBlock = document.createElement("span");
  titleBlock.className = "phase-title-block";
  const titleLine = document.createElement("span");
  titleLine.className = "phase-title-line";
  const heading = document.createElement("h3");
  heading.textContent = phase.name;
  const status = document.createElement("span");
  status.className = "phase-status";
  status.dataset.phaseId = phase.id;
  applyPhaseStatus(status, phase);
  titleLine.append(heading, status);
  const date = document.createElement("span");
  date.className = "phase-date";
  date.textContent = phase.date;
  const english = document.createElement("span");
  english.className = "phase-en";
  english.textContent = phase.enName;
  titleBlock.append(titleLine, english);

  const summaryBlock = document.createElement("span");
  summaryBlock.className = "phase-summary-block";
  const summary = document.createElement("p");
  summary.className = "phase-summary";
  summary.textContent = phase.summary;
  summaryBlock.append(summary);

  const arrow = document.createElement("span");
  arrow.className = "phase-arrow";
  arrow.innerHTML = arrowIcon;
  card.append(index, titleBlock, date, summaryBlock, arrow);
  return card;
}

function renderPhases(content) {
  elements.journeyRail.replaceChildren(...content.phases.map(createPhaseCard));
}

function refreshPhaseStatuses() {
  if (!state.content) return;
  for (const phase of state.content.phases) {
    const status = elements.journeyRail.querySelector(`[data-phase-id="${phase.id}"]`);
    applyPhaseStatus(status, phase);
  }
  if (elements.detailDialog.open && state.currentDetailType === "phase") {
    const phase = state.content.phases.find((item) => item.id === state.currentDetailId);
    applyPhaseStatus(elements.detailStatus, phase);
  }
}

function renderTracks(content) {
  setText(elements.trackTitle, content.trackIntro?.title);
  setText(elements.trackIntro, content.trackIntro?.description);
  elements.trackGrid.replaceChildren();
  for (const track of content.tracks || []) {
    const card = document.createElement("article");
    card.className = "track-card";
    card.dataset.track = track.id;

    const top = document.createElement("div");
    top.className = "track-card-top";
    const index = document.createElement("span");
    index.className = "track-index";
    index.textContent = track.index;
    const subtitle = document.createElement("span");
    subtitle.className = "track-subtitle";
    subtitle.textContent = track.subtitle;
    top.append(index, subtitle);

    const title = document.createElement("h3");
    title.textContent = track.name;
    const titleRow = document.createElement("div");
    titleRow.className = "track-title-row";
    const figure = document.createElement("img");
    figure.className = "track-figure";
    figure.src = track.image;
    figure.alt = "";
    titleRow.append(title, figure);
    const description = document.createElement("p");
    description.className = "track-description";
    description.textContent = track.description;
    const directionLabel = document.createElement("p");
    directionLabel.className = "track-direction-label";
    directionLabel.textContent = "作品方向可包括：";
    const list = document.createElement("ul");
    for (const direction of track.directions || []) {
      const item = document.createElement("li");
      item.textContent = direction;
      list.append(item);
    }
    card.append(top, titleRow, description, directionLabel, list);
    elements.trackGrid.append(card);
  }
}

function createGuideCard(guide) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "guide-card";
  card.dataset.detailType = guide.id === "support" ? "support" : "guide";
  card.dataset.detailId = guide.id;
  card.dataset.searchText = `${guide.title} ${guide.kicker} ${guide.summary} ${guide.body}`.toLowerCase();

  const top = document.createElement("span");
  top.className = "guide-card-top";
  const icon = document.createElement("span");
  icon.className = "guide-icon";
  icon.dataset.guideId = guide.id;
  if (guide.image) {
    const figure = document.createElement("img");
    figure.src = guide.image;
    figure.alt = "";
    icon.append(figure);
  } else {
    icon.innerHTML = cloneIcon(guide.icon);
  }
  const index = document.createElement("span");
  index.className = "guide-card-index";
  index.textContent = `${guide.index} / ${guide.kicker}`;
  const heading = document.createElement("h3");
  heading.textContent = guide.title;
  const headingBlock = document.createElement("span");
  headingBlock.className = "guide-card-heading";
  headingBlock.append(index, heading);
  top.append(icon, headingBlock);

  const summary = document.createElement("p");
  summary.textContent = guide.summary;
  const bottom = document.createElement("span");
  bottom.className = "guide-card-bottom";
  const label = document.createElement("span");
  label.textContent = guide.id === "support" ? "查看资源" : "阅读指南";
  const arrow = document.createElement("span");
  arrow.className = "guide-card-arrow";
  arrow.innerHTML = arrowIcon;
  bottom.append(label, arrow);

  card.append(top, summary, bottom);
  return card;
}

function renderGuides(content) {
  elements.guideGrid.replaceChildren(...content.guides.map(createGuideCard));
}

function renderCampus(content) {
  elements.campusEvents.replaceChildren();
  const campusEvents = [...(content.campusEvents || [])].sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || ""), "zh-CN", { numeric: true })
  );
  for (const event of campusEvents) {
    const card = document.createElement("article");
    card.className = "campus-event";

    const date = document.createElement("span");
    date.className = "campus-event-date";
    date.textContent = event.date;
    const marker = document.createElement("span");
    marker.className = "campus-event-marker";
    const contentBlock = document.createElement("div");
    contentBlock.className = "campus-event-content";

    const title = document.createElement("h3");
    title.textContent = event.school;
    contentBlock.append(title);
    card.append(date, marker, contentBlock);
    elements.campusEvents.append(card);
  }
  setText(elements.campusNote, content.campusNote);
}

function renderAwards(content) {
  const awards = content.awards;
  if (!awards) return;
  setText(elements.awardsTitle, awards.title);
  setText(elements.awardsPool, awards.prizePool);

  const createAwardRow = (award) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const countCell = document.createElement("td");
    const valueCell = document.createElement("td");
    const name = document.createElement("strong");
    name.textContent = award.name;
    name.className = "award-name";
    countCell.textContent = award.quota;
    countCell.className = "award-count";
    const value = document.createElement("span");
    value.textContent = award.value;
    value.className = "award-value";
    nameCell.append(name);
    valueCell.append(value);
    row.append(nameCell, countCell, valueCell);
    return row;
  };

  elements.awardsMain.replaceChildren(...(awards.mainAwards || []).map(createAwardRow));
  elements.specialAwardsList.replaceChildren(...(awards.specialAwards || []).map(createAwardRow));
  elements.campusAwardsList.replaceChildren(...(awards.campusAwards || []).map(createAwardRow));

  elements.awardBenefits.replaceChildren();
  (awards.benefits || []).forEach((benefit, index) => {
    const item = document.createElement("li");
    const trigger = document.createElement(benefit.url ? "a" : "button");
    trigger.className = "benefit-trigger";
    trigger.textContent = benefit.title;
    if (benefit.url) {
      trigger.href = benefit.url;
      trigger.target = "_blank";
      trigger.rel = "noopener noreferrer";
    } else {
      trigger.type = "button";
      trigger.addEventListener("click", () => openDetail("benefit", String(index)));
    }
    item.append(trigger);
    elements.awardBenefits.append(item);
  });
  setText(elements.awardsNote, awards.note);
}

function renderSupport(content) {
  const support = content.support;
  if (!support) return;
  setText(elements.supportKicker, support.eyebrow);
  setText(elements.supportTitle, support.title);
  setText(elements.supportPlatformTitle, support.platformTitle);
  setText(elements.supportPlatformDesc, support.platformDescription);
  setText(elements.supportPlatformAction, support.platformActionLabel || "阅读技术指南");
  setText(elements.supportApiNote, support.apiNote);
  elements.supportPlatformLink.href = support.platformUrl;
  const tokenResource = support.tokenResource || {};
  setText(elements.supportTokenTitle, tokenResource.title);
  setText(elements.supportTokenDesc, tokenResource.description);
  setText(elements.supportTokenAction, tokenResource.actionLabel || "Token 领取");
  elements.supportTokenLink.href = tokenResource.url || "#";
  elements.supportIpImage.src = support.ipResource.image;
  setText(elements.supportIpTitle, support.ipResource.title);
  setText(elements.supportIpDesc, support.ipResource.description);
  elements.supportIpDownload.href = support.ipResource.download;
  setText(elements.supportSkillTitle, support.skillResource.title);
  setText(elements.supportSkillDesc, support.skillResource.description);
  elements.supportSkillDownload.href = support.skillResource.download;

  const apiNotice = support.apiNotice || {};
  setText(elements.apiNoticeTitle, apiNotice.title);
  setText(elements.apiNoticeLead, apiNotice.lead);
  elements.apiNoticeWarning.replaceChildren();
  appendFormattedText(elements.apiNoticeWarning, apiNotice.warning);
  setText(elements.apiNoticeCondition, apiNotice.condition);
  elements.apiNoticeMeasures.replaceChildren();
  for (const measure of apiNotice.measures || []) {
    const item = document.createElement("li");
    item.textContent = measure;
    elements.apiNoticeMeasures.append(item);
  }
  setText(elements.apiNoticeClosing, apiNotice.closing);

  elements.supportApiGrid.replaceChildren();
  for (const api of support.apis || []) {
    const link = document.createElement("a");
    link.className = "api-card";
    link.href = support.platformUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const top = document.createElement("div");
    top.className = "api-card-top";
    const index = document.createElement("span");
    index.textContent = api.index;
    const method = document.createElement("code");
    method.textContent = api.method;
    top.append(index, method);
    const title = document.createElement("h4");
    title.textContent = api.name;
    const endpoint = document.createElement("code");
    endpoint.className = "api-endpoint";
    endpoint.textContent = api.endpoint;
    const summary = document.createElement("p");
    summary.textContent = api.summary;
    const quota = document.createElement("span");
    quota.className = "api-quota";
    quota.textContent = api.quota;
    link.append(top, title, endpoint, summary, quota);
    elements.supportApiGrid.append(link);
  }
}

function renderFaqs(content) {
  elements.faqList.replaceChildren();
  content.faqs.forEach((faq, index) => {
    const item = document.createElement("div");
    item.className = "faq-item";
    item.dataset.faqText = `${faq.question} ${faq.answer}`.toLowerCase();
    const button = document.createElement("button");
    button.type = "button";
    button.className = "faq-question";
    button.setAttribute("aria-expanded", "false");
    const label = document.createElement("span");
    label.textContent = faq.question;
    const plus = document.createElement("span");
    plus.className = "faq-plus";
    button.append(label, plus);
    const answer = document.createElement("div");
    answer.className = "faq-answer";
    const inner = document.createElement("div");
    renderRichText(inner, faq.answer);
    answer.append(inner);
    button.addEventListener("click", () => {
      const isOpen = item.classList.toggle("is-open");
      button.setAttribute("aria-expanded", String(isOpen));
    });
    item.append(button, answer);
    elements.faqList.append(item);
  });
}

function renderFooter(content) {
  const slogan = String(content.footer.slogan || "");
  const breakAt = Math.max(slogan.indexOf(" "), slogan.indexOf("，"));
  elements.footerSlogan.replaceChildren();
  if (breakAt > 0) {
    elements.footerSlogan.append(
      document.createTextNode(slogan.slice(0, breakAt)),
      document.createElement("br"),
      document.createTextNode(slogan.slice(breakAt + 1).trim())
    );
  } else {
    elements.footerSlogan.textContent = slogan;
  }
  setText(elements.footerNote, content.footer.note);
  setText(elements.officialAssistantButton, content.footer.contactLabel);
  const footerBackground = String(content.footer.backgroundImage || "").trim();
  if (/^(https?:\/\/|\/)/i.test(footerBackground)) {
    elements.contactBackground.src = footerBackground;
    elements.contactBackground.hidden = false;
  } else {
    elements.contactBackground.removeAttribute("src");
    elements.contactBackground.hidden = true;
  }
  elements.contactAssistantImage.src = content.footer.assistantImage;
  elements.assistantImage.src = content.footer.assistantImage;
  setText(elements.footerUpdated, `最后更新 ${formatDate(content.meta.updatedAt)}`);
}

function hydrate(content) {
  state.content = content;
  renderLanding(content);
  setText(elements.announcement, content.meta.announcement);
  setText(elements.updatedDate, formatDate(content.meta.updatedAt));
  renderPhases(content);
  renderTracks(content);
  renderGuides(content);
  renderCampus(content);
  renderAwards(content);
  renderSupport(content);
  renderFaqs(content);
  renderFooter(content);
}

function buildSearchIndex(content) {
  const results = [
    ...content.guides.map((guide) => ({
      type: "guide",
      id: guide.id,
      index: guide.index,
      title: guide.title,
      description: guide.summary,
      typeLabel: "参赛指南",
      searchText: `${guide.title} ${guide.summary} ${guide.body}`.toLowerCase()
    })),
    ...content.faqs.map((faq, index) => ({
      type: "faq",
      id: String(index),
      index: String(index + 1).padStart(2, "0"),
      title: faq.question,
      description: faq.answer,
      typeLabel: "常见问题",
      searchText: `${faq.question} ${faq.answer}`.toLowerCase()
    })),
    ...content.phases.map((phase) => ({
      type: "phase",
      id: phase.id,
      index: phase.index,
      title: phase.name,
      description: `${getPhaseStatus(phase).label} · ${phase.summary}`,
      typeLabel: "赛事流程",
      searchText: `${phase.name} ${phase.enName} ${phase.summary} ${phase.body} ${(phase.bullets || []).join(" ")}`.toLowerCase()
    }))
  ];

  const seenTitles = new Set();
  return results.filter((result) => {
    const key = result.title.trim().replace(/\s+/g, "").toLowerCase();
    if (seenTitles.has(key)) return false;
    seenTitles.add(key);
    return true;
  });
}

function createCommandResult(result, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `command-result${index === state.selectedResult ? " is-selected" : ""}`;
  button.dataset.resultIndex = String(index);
  const icon = document.createElement("span");
  icon.className = "command-result-icon";
  icon.textContent = result.index;
  const copy = document.createElement("span");
  const title = document.createElement("strong");
  title.textContent = result.title;
  const description = document.createElement("small");
  description.textContent = result.description;
  copy.append(title, description);
  const type = document.createElement("span");
  type.className = "command-result-type";
  type.textContent = result.typeLabel;
  button.append(icon, copy, type);
  button.addEventListener("click", () => openSearchResult(index));
  return button;
}

function updateCommandResults() {
  if (!state.content) return;
  const query = elements.commandInput.value.trim().toLowerCase();
  const allResults = buildSearchIndex(state.content);
  const quickResults = [
    allResults.find((item) => item.type === "guide" && item.id === "signup"),
    allResults.find((item) => item.type === "guide" && item.id === "submission"),
    allResults.find((item) => item.type === "phase" && item.id === "review"),
    allResults.find((item) => item.type === "phase" && item.id === "final"),
    allResults.find((item) => item.type === "guide" && item.id === "support")
  ].filter(Boolean);
  state.searchResults = query
    ? allResults.filter((item) => item.searchText.includes(query)).slice(0, 10)
    : quickResults;
  state.selectedResult = Math.min(state.selectedResult, Math.max(state.searchResults.length - 1, 0));
  elements.commandResults.replaceChildren();
  if (!state.searchResults.length) {
    const empty = document.createElement("div");
    empty.className = "command-empty";
    empty.textContent = `没有找到“${elements.commandInput.value.trim()}”，试试更短的关键词。`;
    elements.commandResults.append(empty);
    return;
  }
  state.searchResults.forEach((result, index) => {
    elements.commandResults.append(createCommandResult(result, index));
  });
}

function openSearch() {
  if (elements.searchDialog.open) return;
  state.selectedResult = 0;
  elements.commandInput.value = "";
  updateCommandResults();
  elements.searchDialog.showModal();
  document.body.classList.add("dialog-open");
  requestAnimationFrame(() => elements.commandInput.focus());
}

function closeSearch() {
  if (elements.searchDialog.open) elements.searchDialog.close();
  document.body.classList.remove("dialog-open");
}

function openSearchResult(index) {
  const result = state.searchResults[index];
  if (!result) return;
  closeSearch();
  openDetail(result.type, result.id);
}

function renderPhaseTable(tableContent, className = "") {
  const wrapper = document.createElement("div");
  wrapper.className = "detail-table-wrap";
  const table = document.createElement("table");
  table.className = `detail-table${className ? ` ${className}` : ""}`;
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const label of tableContent.columns || []) {
    const cell = document.createElement("th");
    cell.textContent = label;
    headRow.append(cell);
  }
  thead.append(headRow);
  const tbody = document.createElement("tbody");
  for (const values of tableContent.rows || []) {
    const row = document.createElement("tr");
    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      cell.dataset.label = tableContent.columns?.[index] || "";
      row.append(cell);
    });
    tbody.append(row);
  }
  table.append(thead, tbody);
  wrapper.append(table);
  return wrapper;
}

function renderBulletList(items) {
  const list = document.createElement("ul");
  for (const bullet of items || []) {
    const item = document.createElement("li");
    item.textContent = bullet;
    list.append(item);
  }
  return list;
}

function detailFooter(note = "", actions = []) {
  elements.detailFooter.replaceChildren();
  const validActions = Array.isArray(actions)
    ? actions.filter((action) => action?.label)
    : [];
  elements.detailFooter.hidden = !note && !validActions.length;
  if (note) {
    const copy = document.createElement("p");
    copy.textContent = note;
    elements.detailFooter.append(copy);
  }
  if (!validActions.length) return;
  const actionGroup = document.createElement("div");
  actionGroup.className = "detail-footer-actions";
  for (const action of validActions) {
    const link = document.createElement(action.url ? "a" : "button");
    link.className = `button button-primary${action.className ? ` ${action.className}` : ""}`;
    if (action.url) {
      link.href = action.url;
      if (/^https?:\/\//.test(action.url)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
    } else {
      link.type = "button";
      link.addEventListener("click", () => {
        closeDetail();
        document.querySelector("#contact").scrollIntoView({ behavior: "auto" });
      });
    }
    link.textContent = action.label;
    actionGroup.append(link);
  }
  elements.detailFooter.append(actionGroup);
}

function openDetail(type, id) {
  const content = state.content;
  if (!content) return;
  if (type === "support" || (type === "guide" && id === "support")) {
    openSupport();
    return;
  }
  state.currentDetailType = type;
  state.currentDetailId = id;
  elements.detailContent.replaceChildren();
  elements.detailStatus.textContent = "";

  if (type === "phase") {
    const phase = content.phases.find((item) => item.id === id);
    if (!phase) return;
    setText(elements.detailKicker, `PROCESS / ${phase.enName}`);
    setText(elements.detailIndex, phase.index);
    applyPhaseStatus(elements.detailStatus, phase);
    setText(elements.detailTitle, phase.name);
    setText(elements.detailSummary, phase.summary);
    const dateBlock = document.createElement("div");
    dateBlock.className = "detail-date-block";
    const dot = document.createElement("i");
    const dateCopy = document.createElement("span");
    dateCopy.textContent = phase.date;
    dateBlock.append(dot, dateCopy);
    elements.detailContent.append(dateBlock);
    const paragraph = document.createElement("p");
    paragraph.textContent = phase.body;
    elements.detailContent.append(paragraph);
    if (phase.table?.rows?.length) {
      elements.detailContent.append(
        renderPhaseTable(phase.table, phase.id === "submission" ? "submission-table" : "")
      );
    }
    if (phase.bullets?.length) {
      elements.detailContent.append(renderBulletList(phase.bullets));
    }
    if (phase.metrics?.length) {
      const heading = document.createElement("h3");
      heading.textContent = phase.metricsTitle || "评分维度";
      elements.detailContent.append(
        heading,
        renderPhaseTable(
          {
            columns: ["评分维度", "权重", "关注点"],
            rows: phase.metrics.map((metric) => [
              metric.dimension,
              metric.weight,
              metric.description
            ])
          },
          "score-table"
        )
      );
    }
    const canVisit = Boolean(phase.ctaUrl && phase.ctaUrl !== "#");
    const phaseActions = [];
    if (canVisit) {
      const actionClass = ["recruiting", "submission"].includes(phase.id)
        ? "detail-footer-button-large"
        : "";
      phaseActions.push({
        label: phase.ctaLabel || "查看官方入口",
        url: phase.ctaUrl,
        className: actionClass
      });
      if (phase.secondaryCtaLabel) {
        phaseActions.push({
          label: phase.secondaryCtaLabel,
          url: phase.secondaryCtaUrl || phase.ctaUrl,
          className: actionClass
        });
      }
    }
    detailFooter(`更新于 ${formatDate(content.meta.updatedAt)} · 以官方最新通知为准`, phaseActions);
  }

  if (type === "guide") {
    const guide = content.guides.find((item) => item.id === id);
    if (!guide) return;
    setText(elements.detailKicker, `GUIDE / ${guide.kicker}`);
    setText(elements.detailIndex, guide.index);
    setText(elements.detailTitle, guide.title);
    setText(elements.detailSummary, guide.summary);
    renderRichText(elements.detailContent, guide.body);
    const legacyGuideActions = {
      signup: ["报名入口", content.meta.registrationUrl],
      submission: ["作品提交", content.meta.registrationUrl]
    };
    const [legacyLabel, legacyUrl] = legacyGuideActions[guide.id] || ["联系赛事团队", ""];
    const guideActions = [{
      label: guide.ctaLabel || legacyLabel,
      url: guide.ctaUrl || legacyUrl,
      className: ["signup", "submission"].includes(guide.id) ? "detail-footer-button-large" : ""
    }];
    if (guide.secondaryCtaLabel) {
      guideActions.push({
        label: guide.secondaryCtaLabel,
        url: guide.secondaryCtaUrl || legacyUrl,
        className: "detail-footer-button-large"
      });
    }
    detailFooter(`更新于 ${formatDate(content.meta.updatedAt)} · 仍有疑问请联系赛事团队`, guideActions);
  }

  if (type === "faq") {
    const faq = content.faqs[Number(id)];
    if (!faq) return;
    setText(elements.detailKicker, "FAQ / QUICK ANSWER");
    setText(elements.detailIndex, String(Number(id) + 1).padStart(2, "0"));
    setText(elements.detailTitle, faq.question);
    setText(elements.detailSummary, "来自参赛者最常见的问题");
    renderRichText(elements.detailContent, faq.answer);
    detailFooter(
      `更新于 ${formatDate(content.meta.updatedAt)} · 以官方最新通知为准`,
      [{ label: "联系赛事团队" }]
    );
  }

  if (type === "benefit") {
    const benefit = content.awards?.benefits?.[Number(id)];
    if (!benefit) return;
    setText(elements.detailKicker, "BENEFITS / PARTICIPANT PERK");
    setText(elements.detailIndex, String(Number(id) + 1).padStart(2, "0"));
    setText(elements.detailTitle, benefit.title);
    setText(elements.detailSummary, "终极黑客奖配套权益说明");
    const paragraph = document.createElement("p");
    paragraph.textContent = benefit.description;
    elements.detailContent.append(paragraph);
    detailFooter(`更新于 ${formatDate(content.meta.updatedAt)} · 以官方最新通知为准`);
  }

  elements.detailDialog.showModal();
  document.body.classList.add("dialog-open");
  elements.detailDialog.querySelector(".detail-body").scrollTop = 0;
}

function closeDetail() {
  if (elements.detailDialog.open) elements.detailDialog.close();
  document.body.classList.remove("dialog-open");
}

function enterSite() {
  if (!state.introOpen) return;
  state.introOpen = false;
  elements.intro.classList.add("is-leaving");
  elements.intro.setAttribute("aria-hidden", "true");
  elements.siteShell.removeAttribute("aria-hidden");
  window.setTimeout(() => {
    document.body.classList.remove("intro-active");
    elements.intro.hidden = true;
    window.scrollTo({ top: 0, behavior: "instant" });
    const hashTarget = window.location.hash && document.querySelector(window.location.hash);
    if (hashTarget) {
      hashTarget.scrollIntoView({ behavior: "instant" });
    }
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 10 : 430);
}

function returnToIntro(event) {
  if (event) event.preventDefault();
  if (elements.supportDialog.open) closeSupport();
  if (elements.searchDialog.open) closeSearch();
  if (elements.detailDialog.open) closeDetail();
  state.introOpen = true;
  window.scrollTo({ top: 0, behavior: "instant" });
  document.body.classList.add("intro-active");
  elements.intro.classList.add("no-transition");
  elements.intro.classList.add("is-restored");
  elements.intro.hidden = false;
  elements.intro.scrollTop = 0;
  elements.intro.scrollLeft = 0;
  elements.intro.removeAttribute("aria-hidden");
  elements.siteShell.setAttribute("aria-hidden", "true");
  history.replaceState(null, "", window.location.pathname + window.location.search);
  elements.intro.classList.remove("is-leaving");
  requestAnimationFrame(() => elements.intro.classList.remove("no-transition"));
}

function openSupport() {
  if (elements.supportDialog.open) return;
  elements.supportDialog.showModal();
  document.body.classList.add("dialog-open");
  elements.supportDialog.querySelector(".support-scroll").scrollTop = 0;
}

function closeSupport() {
  if (elements.supportDialog.open) elements.supportDialog.close();
  document.body.classList.remove("dialog-open");
}

function openAssistant() {
  if (elements.assistantDialog.open) return;
  elements.assistantDialog.showModal();
  document.body.classList.add("dialog-open");
}

function closeAssistant() {
  if (elements.assistantDialog.open) elements.assistantDialog.close();
  document.body.classList.remove("dialog-open");
}

function bindInteractions() {
  const mobileIntro = window.matchMedia("(max-width: 620px)").matches;
  const introHasMoreContent = () => (
    mobileIntro &&
    elements.intro.scrollHeight > elements.intro.clientHeight + 4
  );
  const introReachedEnd = () => (
    elements.intro.scrollTop + elements.intro.clientHeight >= elements.intro.scrollHeight - 8
  );

  elements.enterSite.addEventListener("click", (event) => {
    event.stopPropagation();
    enterSite();
  });
  elements.scrollCue.addEventListener("click", (event) => {
    event.stopPropagation();
    enterSite();
  });
  elements.intro.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) return;
    enterSite();
  });
  let touchStartY = 0;
  elements.intro.addEventListener("touchstart", (event) => {
    touchStartY = event.changedTouches[0]?.clientY || 0;
  }, { passive: true });
  elements.intro.addEventListener("touchend", (event) => {
    const touchEndY = event.changedTouches[0]?.clientY || 0;
    const preface = event.target.closest(".preface-copy");
    if (preface && preface.scrollHeight > preface.clientHeight) return;
    if (introHasMoreContent() && !introReachedEnd()) return;
    if (touchStartY - touchEndY > 35) enterSite();
  }, { passive: true });
  window.addEventListener("wheel", (event) => {
    if (!state.introOpen || event.deltaY <= 10 || event.target.closest("dialog")) return;
    const preface = event.target.closest(".preface-copy");
    if (preface && preface.scrollHeight > preface.clientHeight) return;
    if (introHasMoreContent() && !introReachedEnd()) return;
    enterSite();
  }, { passive: true });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-detail-type]");
    if (trigger) openDetail(trigger.dataset.detailType, trigger.dataset.detailId);
  });

  elements.searchTrigger.addEventListener("click", openSearch);
  elements.faqSearchButton.addEventListener("click", openSearch);
  document.querySelectorAll("[data-open-support]").forEach((button) => {
    button.addEventListener("click", openSupport);
  });
  elements.supportClose.addEventListener("click", closeSupport);
  elements.supportDialog.addEventListener("click", (event) => {
    if (event.target === elements.supportDialog) closeSupport();
  });
  elements.supportDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
  document.querySelectorAll("[data-open-assistant]").forEach((button) => {
    button.addEventListener("click", openAssistant);
  });
  elements.assistantClose.addEventListener("click", closeAssistant);
  elements.assistantDialog.addEventListener("click", (event) => {
    if (event.target === elements.assistantDialog) closeAssistant();
  });
  elements.assistantDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
  elements.commandClose.addEventListener("click", closeSearch);
  elements.commandInput.addEventListener("input", () => {
    state.selectedResult = 0;
    updateCommandResults();
  });
  elements.commandInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      state.selectedResult = Math.min(state.selectedResult + 1, state.searchResults.length - 1);
      updateCommandResults();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      state.selectedResult = Math.max(state.selectedResult - 1, 0);
      updateCommandResults();
    } else if (event.key === "Enter") {
      event.preventDefault();
      openSearchResult(state.selectedResult);
    }
  });
  elements.searchDialog.addEventListener("click", (event) => {
    if (event.target === elements.searchDialog) closeSearch();
  });
  elements.searchDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
  elements.detailClose.addEventListener("click", closeDetail);
  elements.detailDialog.addEventListener("click", (event) => {
    if (event.target === elements.detailDialog) closeDetail();
  });
  elements.detailDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));

  elements.mobileMenuButton.addEventListener("click", () => {
    const isOpen = elements.mobileMenu.classList.toggle("is-open");
    elements.mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
  });
  elements.mobileMenu.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) {
      elements.mobileMenu.classList.remove("is-open");
      elements.mobileMenuButton.setAttribute("aria-expanded", "false");
    }
  });
  document.querySelectorAll("[data-return-intro]").forEach((link) => {
    link.addEventListener("click", returnToIntro);
  });

  window.addEventListener("keydown", (event) => {
    if (
      state.introOpen &&
      ["ArrowDown", "PageDown", " "].includes(event.key) &&
      !elements.searchDialog.open
    ) {
      event.preventDefault();
      enterSite();
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
    }
    if (event.key === "Escape") {
      elements.mobileMenu.classList.remove("is-open");
      elements.mobileMenuButton.setAttribute("aria-expanded", "false");
    }
  });

  let scrollTicking = false;
  window.addEventListener("scroll", () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      elements.header.classList.toggle("is-scrolled", window.scrollY > 20);
      scrollTicking = false;
    });
  }, { passive: true });

  const revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) entry.target.classList.add("is-visible");
    }
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal-on-scroll").forEach((element) => revealObserver.observe(element));

  const sectionObserver = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    document.querySelectorAll(".main-nav a").forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${visible.target.id}`);
    });
  }, { rootMargin: "-30% 0px -55% 0px", threshold: [0, 0.2, 0.5] });
  document.querySelectorAll("main > section[id]").forEach((section) => sectionObserver.observe(section));
}

async function loadContent({ announce = false } = {}) {
  const response = await fetch("/api/content", { cache: "no-store" });
  if (!response.ok) throw new Error("内容加载失败");
  const content = await response.json();
  hydrate(content);
  if (announce) showToast("赛事指南已同步至最新内容");
}

function connectUpdates() {
  const poll = async () => {
    if (state.syncBusy || document.hidden) return;
    state.syncBusy = true;
    try {
      const response = await fetch("/api/content", { cache: "no-store" });
      if (!response.ok) return;
      const content = await response.json();
      if (content.meta.updatedAt !== state.content?.meta.updatedAt) {
        hydrate(content);
        showToast("赛事指南已同步至最新内容");
      }
    } catch {
      // Keep the current page usable and retry on the next interval.
    } finally {
      state.syncBusy = false;
    }
  };

  clearInterval(state.syncTimer);
  state.syncTimer = setInterval(poll, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) poll();
  });
}

async function init() {
  elements.siteShell.setAttribute("aria-hidden", "true");
  bindInteractions();
  try {
    await loadContent();
    connectUpdates();
    clearInterval(state.statusTimer);
    state.statusTimer = setInterval(refreshPhaseStatuses, 60_000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshPhaseStatuses();
    });
    if (window.location.hash) {
      window.setTimeout(enterSite, 100);
    }
  } catch {
    showToast("赛事内容加载失败，请检查服务后刷新");
  }
}

init();
