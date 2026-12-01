// Phone lists become cards. A nested table, a video, or a picture outside the
// title cell cannot sit in a label and value pair, so that list scrolls inside
// the table with the first column pinned.

const blocked = "table, iframe, video, canvas";

function viewOf(root) {
  return root.ownerDocument.defaultView;
}

function findCell(row, accessor) {
  const name = `cell-${accessor}`;
  for (const cell of row.querySelectorAll("td")) {
    if (cell.classList.contains(name)) return cell;
  }
  return undefined;
}

function cellAccessor(cell) {
  for (const name of cell.classList) {
    if (name.startsWith("cell-")) return name.slice("cell-".length);
  }
  return undefined;
}

function headingLabel(table, accessor) {
  const id = `heading-${accessor}`;
  for (const heading of table.querySelectorAll("thead th")) {
    if (heading.id !== id) continue;
    const label = heading.querySelector(".sort-column__label");
    const text = (label ?? heading).textContent ?? "";
    return text.replace(/\s+/g, " ").trim();
  }
  return "";
}

function titleCell(row, titleField) {
  const named = findCell(row, titleField);
  if (named?.querySelector("a[href]")) return named;
  const link = row.querySelector("td a[href]");
  const cell = link?.closest("td");
  if (cell instanceof HTMLTableCellElement && !cell.classList.contains("cell-_select")) return cell;
  return named;
}

function cellFits(cell, isTitle) {
  if (cell.querySelector(blocked)) return false;
  if (!isTitle && cell.querySelector("img")) return false;
  return true;
}

function rowFits(row, titleField) {
  const cells = [...row.querySelectorAll("td")].filter((cell) => !cell.classList.contains("cell-_select"));
  if (cells.length === 0) return false;
  const title = titleCell(row, titleField);
  if (!(title instanceof HTMLTableCellElement) || !title.querySelector("a[href]")) return false;
  return cells.every((cell) => cellFits(cell, cell === title));
}

function listMode(root, options) {
  if (options.grouped) return "scroll";
  const rows = [...root.querySelectorAll("tbody tr")].filter((row) => row.querySelector("td"));
  if (rows.length === 0) return "cards";
  return rows.every((row) => rowFits(row, options.titleField)) ? "cards" : "scroll";
}

function clearCards(root) {
  for (const menu of root.querySelectorAll(".snicol-cms-row-menu")) menu.remove();
  for (const node of root.querySelectorAll("[data-card-title], [data-label]")) {
    node.removeAttribute("data-card-title");
    node.removeAttribute("data-label");
  }
}

function menuSignature(editHref, title, hasSelect, canDelete) {
  return [editHref, title, hasSelect ? "select" : "", canDelete ? "delete" : ""].join("\n");
}

function ensureMenu(cell, editHref, title, canDelete) {
  const doc = cell.ownerDocument;
  const checkbox = cell.closest("tr")?.querySelector(".cell-_select input");
  const hasSelect = checkbox instanceof HTMLInputElement;
  const signature = menuSignature(editHref, title, hasSelect, canDelete);
  let menu = cell.querySelector(":scope > .snicol-cms-row-menu");
  if (!(menu instanceof HTMLDetailsElement)) {
    menu = doc.createElement("details");
    menu.className = "snicol-cms-row-menu";
    const summary = doc.createElement("summary");
    summary.className = "snicol-cms-row-menu__button";
    summary.textContent = "Actions";
    const list = doc.createElement("div");
    list.className = "snicol-cms-row-menu__list";
    list.setAttribute("role", "menu");
    menu.append(summary, list);
    cell.append(menu);
  }
  if (menu.dataset.snicolMenu === signature) return;
  menu.dataset.snicolMenu = signature;
  const summary = menu.querySelector("summary");
  if (summary) summary.setAttribute("aria-label", `Actions for ${title}`);
  const list = menu.querySelector(".snicol-cms-row-menu__list");
  if (!list) return;
  list.replaceChildren();
  const edit = doc.createElement("a");
  edit.setAttribute("href", editHref);
  edit.setAttribute("role", "menuitem");
  edit.textContent = "Edit";
  list.append(edit);
  if (hasSelect) {
    const select = doc.createElement("button");
    select.type = "button";
    select.dataset.snicolAction = "select";
    select.setAttribute("role", "menuitem");
    select.textContent = "Select";
    list.append(select);
  }
  if (canDelete) {
    const remove = doc.createElement("button");
    remove.type = "button";
    remove.dataset.snicolAction = "delete";
    remove.setAttribute("role", "menuitem");
    remove.textContent = "Delete";
    list.append(remove);
  }
}

function markRow(row, table, options) {
  const title = titleCell(row, options.titleField);
  for (const cell of row.querySelectorAll("td")) {
    if (cell === title) {
      cell.setAttribute("data-card-title", "");
      cell.removeAttribute("data-label");
      continue;
    }
    cell.removeAttribute("data-card-title");
    if (cell.classList.contains("cell-_select")) {
      cell.removeAttribute("data-label");
      continue;
    }
    const accessor = cellAccessor(cell);
    const label = accessor ? headingLabel(table, accessor) : "";
    if (label) cell.setAttribute("data-label", label);
    else cell.removeAttribute("data-label");
  }
  if (!(title instanceof HTMLTableCellElement)) return;
  const link = title.querySelector("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  const href = link.getAttribute("href");
  if (!href) return;
  const text = link.textContent?.replace(/\s+/g, " ").trim();
  ensureMenu(title, href, text && text.length > 0 ? text : "row", options.canDelete);
}

function selectOnly(row) {
  const body = row.closest("tbody");
  if (!body) return;
  for (const box of body.querySelectorAll(".cell-_select input")) {
    if (!(box instanceof HTMLInputElement)) continue;
    const want = box.closest("tr") === row;
    if (box.checked !== want) box.click();
  }
}

function selectionReady(root, row) {
  const checked = [];
  for (const box of root.querySelectorAll("tbody .cell-_select input")) {
    if (box instanceof HTMLInputElement && box.checked) checked.push(box);
  }
  return checked.length === 1 && checked[0].closest("tr") === row;
}

function listDeleteButton(root) {
  const scope = root.closest(".snicol-cms-shell") ?? root;
  for (const button of scope.querySelectorAll("button")) {
    if (!(button instanceof HTMLButtonElement)) continue;
    if (button.closest(".snicol-cms-row-menu")) continue;
    const text = button.textContent?.replace(/\s+/g, " ").trim();
    if (text === "Delete") return button;
  }
  return undefined;
}

function armDelete(root, row) {
  const view = viewOf(root);
  if (!view) return;
  selectOnly(row);
  let attempts = 0;
  const tick = () => {
    if (!root.isConnected) return;
    attempts += 1;
    if (selectionReady(root, row)) {
      const button = listDeleteButton(root);
      if (button) {
        button.click();
        return;
      }
    }
    if (attempts < 20) view.setTimeout(tick, 16);
  };
  view.setTimeout(tick, 16);
}

function onAction(event) {
  const root = event.currentTarget;
  if (!(root instanceof HTMLElement)) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const action = target.closest("[data-snicol-action]");
  if (!(action instanceof HTMLElement) || !root.contains(action)) return;
  const row = action.closest("tr");
  if (!(row instanceof HTMLTableRowElement)) return;
  const menu = action.closest(".snicol-cms-row-menu");
  if (menu instanceof HTMLDetailsElement) menu.open = false;
  if (action.dataset.snicolAction === "select") {
    const box = row.querySelector(".cell-_select input");
    if (box instanceof HTMLInputElement) box.click();
    return;
  }
  if (action.dataset.snicolAction === "delete") armDelete(root, row);
}

function bindActions(root) {
  if (root.dataset.snicolCardsBound === "true") return;
  root.dataset.snicolCardsBound = "true";
  root.addEventListener("click", onAction);
}

export function enhanceListCards(root, options) {
  const mode = listMode(root, options);
  root.dataset.listLayout = mode;
  if (mode === "scroll") {
    clearCards(root);
    return mode;
  }
  bindActions(root);
  const table = root.querySelector("table");
  if (!(table instanceof HTMLTableElement)) return mode;
  for (const row of table.querySelectorAll("tbody tr")) {
    if (row instanceof HTMLTableRowElement && row.querySelector("td")) markRow(row, table, options);
  }
  return mode;
}
