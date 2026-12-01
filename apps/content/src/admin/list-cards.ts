// Phone lists become cards. A nested table, a video, or a picture outside the
// title cell cannot sit in a label and value pair, so that list scrolls inside
// the table with the first column pinned.

const blocked = "table, iframe, video, canvas";

export type ListCardMode = "cards" | "scroll";

export type ListCardOptions = {
  readonly titleField: string;
  readonly canDelete: boolean;
  readonly grouped?: boolean;
};

function viewOf(root: HTMLElement): Window | null {
  return root.ownerDocument.defaultView;
}

function findCell(row: HTMLTableRowElement, accessor: string): HTMLTableCellElement | undefined {
  const name = `cell-${accessor}`;
  for (const cell of row.querySelectorAll("td")) {
    if (cell.classList.contains(name)) return cell;
  }
  return undefined;
}

function cellAccessor(cell: HTMLTableCellElement): string | undefined {
  for (const name of cell.classList) {
    if (name.startsWith("cell-")) return name.slice("cell-".length);
  }
  return undefined;
}

function headingLabel(table: HTMLTableElement, accessor: string): string {
  const id = `heading-${accessor}`;
  for (const heading of table.querySelectorAll("thead th")) {
    if (heading.id !== id) continue;
    const label = heading.querySelector(".sort-column__label");
    const text = (label ?? heading).textContent ?? "";
    return text.replace(/\s+/g, " ").trim();
  }
  return "";
}

function titleCell(row: HTMLTableRowElement, titleField: string): HTMLTableCellElement | undefined {
  const named = findCell(row, titleField);
  if (named?.querySelector("a[href]")) return named;
  const link = row.querySelector("td a[href]");
  const cell = link?.closest("td");
  if (cell instanceof HTMLTableCellElement && !cell.classList.contains("cell-_select")) return cell;
  return named;
}

function cellFits(cell: HTMLTableCellElement, isTitle: boolean): boolean {
  if (cell.querySelector(blocked)) return false;
  if (!isTitle && cell.querySelector("img")) return false;
  return true;
}

function rowFits(row: HTMLTableRowElement, titleField: string): boolean {
  const cells = [...row.querySelectorAll("td")].filter((cell) => !cell.classList.contains("cell-_select"));
  if (cells.length === 0) return false;
  const title = titleCell(row, titleField);
  if (!(title instanceof HTMLTableCellElement) || !title.querySelector("a[href]")) return false;
  return cells.every((cell) => cellFits(cell, cell === title));
}

function listMode(root: ParentNode, options: ListCardOptions): ListCardMode {
  if (options.grouped) return "scroll";
  const rows = [...root.querySelectorAll("tbody tr")].filter(
    (row): row is HTMLTableRowElement => row instanceof HTMLTableRowElement && row.querySelector("td") !== null,
  );
  if (rows.length === 0) return "cards";
  return rows.every((row) => rowFits(row, options.titleField)) ? "cards" : "scroll";
}

function clearCards(root: ParentNode): void {
  for (const menu of root.querySelectorAll(".snicol-cms-row-menu")) menu.remove();
  for (const node of root.querySelectorAll("[data-card-title], [data-label]")) {
    node.removeAttribute("data-card-title");
    node.removeAttribute("data-label");
  }
}

function menuSignature(editHref: string, title: string, hasSelect: boolean, canDelete: boolean): string {
  return [editHref, title, hasSelect ? "select" : "", canDelete ? "delete" : ""].join("\n");
}

function ensureMenu(cell: HTMLTableCellElement, editHref: string, title: string, canDelete: boolean): void {
  const doc = cell.ownerDocument;
  const checkbox = cell.closest("tr")?.querySelector(".cell-_select input");
  const hasSelect = checkbox instanceof HTMLInputElement;
  const signature = menuSignature(editHref, title, hasSelect, canDelete);
  const existing = cell.querySelector(":scope > .snicol-cms-row-menu");
  const menu = existing instanceof HTMLDetailsElement ? existing : doc.createElement("details");
  if (!(existing instanceof HTMLDetailsElement)) {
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

function markRow(row: HTMLTableRowElement, table: HTMLTableElement, options: ListCardOptions): void {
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
    const value = (cell.textContent ?? "").replace(/\s+/g, " ").trim();
    const repeated = accessor === "viewPost" || (label.length > 0 && label === value);
    if (label && !repeated) cell.setAttribute("data-label", label);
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

function selectOnly(row: HTMLTableRowElement): void {
  const body = row.closest("tbody");
  if (!body) return;
  for (const box of body.querySelectorAll(".cell-_select input")) {
    if (!(box instanceof HTMLInputElement)) continue;
    const want = box.closest("tr") === row;
    if (box.checked !== want) box.click();
  }
}

function selectionReady(root: ParentNode, row: HTMLTableRowElement): boolean {
  const checked: HTMLInputElement[] = [];
  for (const box of root.querySelectorAll("tbody .cell-_select input")) {
    if (box instanceof HTMLInputElement && box.checked) checked.push(box);
  }
  const only = checked[0];
  return checked.length === 1 && only instanceof HTMLInputElement && only.closest("tr") === row;
}

function listDeleteButton(root: HTMLElement): HTMLButtonElement | undefined {
  const scope = root.closest(".snicol-cms-shell") ?? root;
  for (const button of scope.querySelectorAll("button")) {
    if (!(button instanceof HTMLButtonElement)) continue;
    if (button.closest(".snicol-cms-row-menu")) continue;
    const text = button.textContent?.replace(/\s+/g, " ").trim();
    if (text === "Delete") return button;
  }
  return undefined;
}

function armDelete(root: HTMLElement, row: HTMLTableRowElement): void {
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

function onAction(event: Event): void {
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

function bindActions(root: HTMLElement): void {
  if (root.dataset.snicolCardsBound === "true") return;
  root.dataset.snicolCardsBound = "true";
  root.addEventListener("click", onAction);
}

export function enhanceListCards(root: HTMLElement, options: ListCardOptions): ListCardMode {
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
