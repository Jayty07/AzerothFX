/**
 * Azeroth Combat — WoW-styled DOM pieces: confirm popup, banner, Confirm button, tooltip.
 */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export { esc };

/**
 * A WoW-style popup. Resolves true (yes) or false (no / Escape).
 * choices: optional [{value, label}] shown as radio buttons; input: placeholder for a text box.
 * Resolves { ok, choice, input } when choices or input are given.
 */
export function wowConfirm({ title = "", text = "", detail = "", icon = null, faIcon = null, yes = "Yes", no = "No", choices = null, input = null, color = null } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "azc-modal-backdrop";
    wrap.innerHTML = `
      <div class="azc-popup" role="dialog" aria-modal="true" ${color ? `style="--azc-el:${esc(color)}"` : ""}>
        ${icon ? `<img class="azc-popup-icon" src="${esc(icon)}" alt="">` : faIcon ? `<span class="azc-popup-icon azc-fa-icon"><i class="${esc(faIcon)}"></i></span>` : ""}
        ${title ? `<div class="azc-popup-title">${esc(title)}</div>` : ""}
        <div class="azc-popup-text">${esc(text)}</div>
        ${detail ? `<div class="azc-popup-detail">${esc(detail)}</div>` : ""}
        ${choices?.length > 1 ? `<div class="azc-popup-choices">${choices.map((c, i) => `<label><input type="radio" name="azc-choice" value="${esc(c.value)}" ${i === 0 ? "checked" : ""}> ${esc(c.label)}</label>`).join("")}</div>` : ""}
        ${input !== null ? `<input type="text" class="azc-popup-input" placeholder="${esc(input)}">` : ""}
        <div class="azc-popup-buttons">
          <button type="button" class="azc-btn" data-v="yes">${esc(yes)}</button>
          ${no === null ? "" : `<button type="button" class="azc-btn" data-v="no">${esc(no)}</button>`}
        </div>
      </div>`;
    const done = (ok) => {
      const choice = wrap.querySelector('input[name="azc-choice"]:checked')?.value ?? choices?.[0]?.value ?? null;
      document.removeEventListener("keydown", onKey, true);
      wrap.remove();
      const typed = wrap.querySelector(".azc-popup-input")?.value?.trim() ?? null;
      resolve(choices || input !== null ? { ok, choice, input: typed } : ok);
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); }
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); done(true); }
    };
    wrap.addEventListener("click", (e) => {
      const v = e.target.closest("button")?.dataset.v;
      if (v) done(v === "yes");
    });
    wrap.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap);
    (wrap.querySelector(".azc-popup-input") ?? wrap.querySelector('[data-v="yes"]'))?.focus();
  });
}

/** The instruction banner at the top of the screen. */
export class Banner {
  constructor() {
    this.el = document.createElement("div");
    this.el.className = "azc-banner";
    document.body.appendChild(this.el);
  }
  update({ title, text, counter, hint, color, warn }) {
    this.el.style.setProperty("--azc-el", color ?? "#ffd100");
    this.el.innerHTML = `
      <div class="azc-banner-title">${esc(title)}</div>
      <div class="azc-banner-text">${esc(text)}</div>
      ${counter ? `<div class="azc-banner-counter">${esc(counter)}</div>` : ""}
      ${warn ? `<div class="azc-banner-warn">${esc(warn)}</div>` : ""}
      <div class="azc-banner-hint">${esc(hint ?? "")}</div>`;
  }
  remove() { this.el.remove(); }
}

/** The big Confirm button at the bottom of the screen, with a Cancel button beside it. */
export class ConfirmButton {
  constructor(onClick, label = "Confirm", { onCancel = null, cancelLabel = "Cancel" } = {}) {
    this.wrap = document.createElement("div");
    this.wrap.className = "azc-confirm-bar";
    this.el = document.createElement("button");
    this.el.type = "button";
    this.el.className = "azc-confirm";
    this.el.innerHTML = `<span>${esc(label)}</span>`;
    this.el.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); onClick(); });
    this.wrap.appendChild(this.el);
    if (onCancel) {
      this.cancel = document.createElement("button");
      this.cancel.type = "button";
      this.cancel.className = "azc-cancel";
      this.cancel.innerHTML = `<i class="fa-solid fa-xmark"></i><span>${esc(cancelLabel)}</span>`;
      this.cancel.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); onCancel(); });
      this.wrap.appendChild(this.cancel);
    }
    this.wrap.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); });
    this.wrap.addEventListener("pointerdown", (e) => e.stopPropagation());
    document.body.appendChild(this.wrap);
  }
  setEnabled(on) { this.el.classList.toggle("disabled", !on); }
  remove() { this.wrap.remove(); }
}

/** WoW-style tooltip that follows the pointer. */
let tip = null;
export function showTooltip(html, event) {
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "azc-tooltip";
    document.body.appendChild(tip);
  }
  tip.innerHTML = html;
  tip.style.display = "block";
  moveTooltip(event);
}
export function moveTooltip(event) {
  if (!tip || !event) return;
  const pad = 16;
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let x = event.clientX + pad;
  let y = event.clientY - h - pad;
  if (x + w > window.innerWidth - 8) x = event.clientX - w - pad;
  if (y < 8) y = event.clientY + pad;
  tip.style.left = `${x}px`;
  tip.style.top = `${y}px`;
}
export function hideTooltip() {
  if (tip) tip.style.display = "none";
}
