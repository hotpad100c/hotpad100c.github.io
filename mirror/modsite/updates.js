import { renderMarkdown } from "./markdown.js";
import { t } from "./i18n.js";

const DAY = 24 * 60 * 60 * 1000;

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function collectUpdates(announcements, projects, now = Date.now()) {
  const items = (announcements?.items || []).map((item) => ({
    kind: "announcement",
    key: item.id,
    title: item.title,
    body: item.body || "",
    cover: item.cover || projects.find((project) => project.slug === item.project)?.banner || "",
    project: item.project || "",
    date: item.publishedAt
  }));
  if (announcements?.showRecentUpdates !== false) {
    const since = now - (Number(announcements?.recentDays) || 30) * DAY;
    for (const project of projects) {
      const release = project.releases[0];
      const published = Date.parse(release?.publishedAt || "");
      if (!release || !(published >= since)) continue;
      items.push({
        kind: "release",
        key: `${project.slug}@${release.version}`,
        title: `${project.name} ${release.version}`,
        body: release.notes || "",
        gameVersions: release.gameVersions,
        loaders: release.loaders,
        cover: project.banner || "",
        project: project.slug,
        date: release.publishedAt
      });
    }
  }
  return items.sort((a, b) => Date.parse(b.date || 0) - Date.parse(a.date || 0));
}

const expanded = new Set();

function renderCard(item, lang) {
  const card = element("article", "update-card");
  card.classList.toggle("is-expanded", expanded.has(item.key));

  if (item.cover) {
    const cover = element("img", "update-card__cover");
    cover.src = item.cover;
    cover.alt = "";
    cover.loading = "lazy";
    card.append(cover);
  } else {
    card.append(element("div", "update-card__cover placeholder-banner"));
  }

  const body = element("div", "update-card__body");
  const meta = element("p", "update-card__meta");
  meta.append(element("span", `update-card__kind update-card__kind--${item.kind}`, t(item.kind === "release" ? "updateKindRelease" : "updateKindAnnouncement", {}, lang)));
  if (item.date) {
    meta.append(element("time", "", new Date(item.date).toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", { year: "numeric", month: "short", day: "numeric" })));
  }
  body.append(meta, element("h3", "update-card__title", item.title));

  const content = element("div", "update-card__content long-description");
  if (item.body) content.append(renderMarkdown(item.body));
  if (item.kind === "release") {
    const tags = element("div", "tags");
    [...(item.gameVersions || []).map((version) => t("gameVersion", { version }, lang)), ...(item.loaders || [])].forEach((value) => tags.append(element("span", "tag", value)));
    if (tags.childElementCount) content.append(tags);
  }
  body.append(content);

  const footer = element("div", "update-card__footer");
  const toggle = element("button", "update-card__toggle", t(expanded.has(item.key) ? "updateCollapse" : "updateExpand", {}, lang));
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", String(expanded.has(item.key)));
  footer.append(toggle);
  if (item.project) {
    const link = element("a", "update-card__link", t("updateViewMod", {}, lang));
    link.href = `mod.html?project=${encodeURIComponent(item.project)}`;
    footer.append(link);
  }
  body.append(footer);
  card.append(body);

  const flip = () => {
    if (expanded.has(item.key)) expanded.delete(item.key);
    else expanded.add(item.key);
    const open = expanded.has(item.key);
    card.classList.toggle("is-expanded", open);
    toggle.textContent = t(open ? "updateCollapse" : "updateExpand", {}, lang);
    toggle.setAttribute("aria-expanded", String(open));
  };
  card.addEventListener("click", (event) => {
    if (event.target.closest("a") && !event.target.closest(".update-card__toggle")) return;
    flip();
  });
  return card;
}

export function renderUpdates(section, announcements, projects, lang) {
  const items = collectUpdates(announcements, projects);
  section.hidden = !items.length;
  if (!items.length) return;
  const track = section.querySelector(".updates__track");
  track.replaceChildren(...items.map((item) => renderCard(item, lang)));
  section.querySelector(".updates__nav").hidden = items.length <= 2;
}

export function setupUpdatesNav(section) {
  const track = section.querySelector(".updates__track");
  section.querySelectorAll(".updates__arrow").forEach((button) => {
    button.addEventListener("click", () => {
      const card = track.querySelector(".update-card");
      const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth / 2;
      track.scrollBy({ left: step * Number(button.dataset.dir), behavior: "smooth" });
    });
  });
}
