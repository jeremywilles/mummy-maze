type Child = Node | string | null;
type Props = Record<string, string | boolean | ((e: Event) => void)>;

/** Creates an element. `on*` functions become listeners, `true` a bare attribute. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') node.addEventListener(name.slice(2), value);
    else if (value === true) node.setAttribute(name, '');
    else if (value !== false) node.setAttribute(name, value);
  }
  node.append(...children.filter((c) => c !== null));
  return node;
}

/** A button that gives focus back after a mouse click, so Space keeps meaning "wait". */
export function button(label: Child, onClick: () => void, props: Props = {}): HTMLButtonElement {
  const node = el('button', { type: 'button', ...props }, label);
  node.addEventListener('click', (e) => {
    if (e.detail > 0) node.blur();
    onClick();
  });
  return node;
}

export function toggle(label: string, on: boolean, onChange: (on: boolean) => void): HTMLButtonElement {
  const node = button(label, () => {
    const next = node.getAttribute('aria-pressed') !== 'true';
    node.setAttribute('aria-pressed', String(next));
    onChange(next);
  }, { class: 'toggle', 'aria-pressed': String(on) });
  return node;
}
