"use client";
import { useTranslation } from "@/components/language-provider";

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
const subscribe = () => () => {};
const client = () => true;
const server = () => false;
type Item = { value: string; label: string; disabled: boolean; group: string };
function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((n) =>
      isValidElement<{ children?: ReactNode }>(n)
        ? text(n.props.children)
        : String(n),
    )
    .join("");
}
function options(children: ReactNode, group = "", disabled = false): Item[] {
  return Children.toArray(children).flatMap((node) => {
    if (
      !isValidElement<{
        children?: ReactNode;
        value?: string | number;
        label?: string;
        disabled?: boolean;
      }>(node)
    )
      return [];
    if (node.type === "optgroup")
      return options(
        node.props.children,
        node.props.label ?? "",
        disabled || !!node.props.disabled,
      );
    if (node.type !== "option") return [];
    const label = node.props.label ?? text(node.props.children);
    return [
      {
        value: String(node.props.value ?? label),
        label,
        disabled: disabled || !!node.props.disabled,
        group,
      },
    ];
  });
}
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
export function SearchableSelect(
  props: SelectHTMLAttributes<HTMLSelectElement>,
) {
  const tr = useTranslation();
  const hydrated = useSyncExternalStore(subscribe, client, server);
  const generated = useId();
  const id = props.id ?? generated;
  const listId = id + "-options";
  const native = useRef<HTMLSelectElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [localValue, setLocalValue] = useState(
    String(props.defaultValue ?? ""),
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({
    left: 0,
    top: 0,
    width: 0,
    maxHeight: 260,
  });
  const all = useMemo(() => options(props.children), [props.children]);
  const value = String(props.value ?? localValue);
  const selected = all.find((o) => o.value === value) ?? all[0];
  const matches = useMemo(
    () =>
      all.filter((o) =>
        normalize(o.label + " " + o.group).includes(normalize(query)),
      ),
    [all, query],
  );
  const enabled = useMemo(() => matches.filter((o) => !o.disabled), [matches]);
  const activeItem = enabled[Math.min(active, Math.max(0, enabled.length - 1))];
  const show = () => {
    const box = input.current?.getBoundingClientRect();
    if (!box || props.disabled) return;
    const below = window.innerHeight - box.bottom - 12;
    const above = below < 160 && box.top > below;
    const height = Math.max(80, Math.min(280, above ? box.top - 12 : below));
    setPosition({
      left: Math.max(8, Math.min(box.left, innerWidth - box.width - 8)),
      top: above ? box.top - height - 4 : box.bottom + 4,
      width: Math.min(box.width, innerWidth - 16),
      maxHeight: height,
    });
    setQuery("");
    setActive(0);
    setOpen(true);
  };
  const choose = (option: Item) => {
    if (option.disabled || !native.current) return;
    setLocalValue(option.value);
    setOpen(false);
    setQuery("");
    native.current.value = option.value;
    native.current.dispatchEvent(new Event("change", { bubbles: true }));
  };
  useEffect(() => {
    if (!open) return;
    const reposition = (event?: Event) => {
      // Typing a long label scrolls the input horizontally; only page scrolling closes it.
      if (event?.target === input.current) return;
      if (
        event?.target instanceof Element &&
        event.target.closest(".searchable-popup")
      )
        return;
      // A picker must not follow the viewport and intercept scrolling after selection.
      if (event?.type === "scroll") {
        setOpen(false);
        setQuery("");
        return;
      }
      const box = input.current?.getBoundingClientRect();
      if (!box) return;
      const viewport = window.visualViewport;
      const height = viewport?.height ?? window.innerHeight;
      const offset = viewport?.offsetTop ?? 0;
      const below = height + offset - box.bottom - 12;
      const above = below < 160 && box.top - offset > below;
      const maxHeight = Math.max(
        80,
        Math.min(280, above ? box.top - offset - 12 : below),
      );
      const nextPosition = {
        left: Math.max(8, Math.min(box.left, innerWidth - box.width - 8)),
        top: Math.max(
          offset + 8,
          Math.min(
            above ? box.top - maxHeight - 4 : box.bottom + 4,
            offset + height - maxHeight - 8,
          ),
        ),
        width: Math.min(box.width, innerWidth - 16),
        maxHeight,
      };
      setPosition((previous) =>
        previous.left === nextPosition.left &&
        previous.top === nextPosition.top &&
        previous.width === nextPosition.width &&
        previous.maxHeight === nextPosition.maxHeight
          ? previous
          : nextPosition,
      );
    };
    reposition();
    window.addEventListener("resize", reposition);
    document.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("resize", reposition);
      document.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
    };
  }, [open]);
  useEffect(() => {
    if (!open || !activeItem) return;
    const option = document.getElementById(
      listId + "-" + all.indexOf(activeItem),
    );
    const popup = option?.closest(".searchable-popup");
    if (!option || !popup) return;
    // Scroll only the options, never the page behind the floating picker.
    const item = option.getBoundingClientRect();
    const bounds = popup.getBoundingClientRect();
    if (item.top < bounds.top) popup.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom)
      popup.scrollTop += item.bottom - bounds.bottom;
  }, [open, active, query, listId, activeItem, all]);
  useEffect(() => {
    const form = native.current?.form;
    const reset = () => {
      setLocalValue(String(props.defaultValue ?? ""));
      setOpen(false);
      setQuery("");
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [hydrated, props.defaultValue]);
  if (!hydrated) return <select {...props} />;
  return (
    <span className="searchable-select">
      <input
        ref={input}
        id={id}
        role="combobox"
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-label={props["aria-label"]}
        aria-labelledby={props["aria-labelledby"]}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={props["aria-invalid"]}
        aria-required={props.required}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          open && activeItem
            ? listId + "-" + all.indexOf(activeItem)
            : undefined
        }
        disabled={props.disabled}
        value={open ? query : (selected?.label ?? "")}
        placeholder={open ? tr("Type to search…") : undefined}
        onClick={() => {
          if (!open) show();
        }}
        onBlur={() => {
          setOpen(false);
          setQuery("");
        }}
        onChange={(e) => {
          if (!open) show();
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setOpen(false);
            setQuery("");
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) show();
            else
              setActive((i) =>
                Math.max(
                  0,
                  Math.min(
                    enabled.length - 1,
                    i + (e.key === "ArrowDown" ? 1 : -1),
                  ),
                ),
              );
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (activeItem) choose(activeItem);
          } else if (e.key === "Tab") {
            setOpen(false);
            setQuery("");
          }
        }}
      />
      <svg
        className="searchable-chevron"
        aria-hidden="true"
        focusable="false"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
      <select
        {...props}
        ref={native}
        id={id + "-native"}
        aria-label={undefined}
        aria-labelledby={undefined}
        aria-hidden="true"
        tabIndex={-1}
        hidden
      />
      {open &&
        createPortal(
          <div
            className="searchable-popup"
            role="region"
            tabIndex={0}
            aria-label={tr("Search options")}
            style={{ position: "fixed", ...position }}
            onMouseDown={(e) => {
              // Preserve focus without suppressing Safari touch-generated clicks.
              e.preventDefault();
            }}
          >
            <ul
              id={listId}
              role="listbox"
              aria-label={props["aria-label"] ?? tr("Available options")}
            >
              {matches.map((o) => (
                <li
                  id={listId + "-" + all.indexOf(o)}
                  key={o.value}
                  role="option"
                  aria-label={o.label}
                  aria-selected={o.value === selected?.value}
                  aria-disabled={o.disabled || undefined}
                  className={o === activeItem ? "active" : ""}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    choose(o);
                  }}
                >
                  <span>{o.label}</span> {o.group && <small>{o.group}</small>}{" "}
                  {o.value === selected?.value && (
                    <span aria-hidden="true"> ✓</span>
                  )}
                </li>
              ))}
            </ul>
            {!matches.length && (
              <p role="status">{tr("No matches. Try another word.")}</p>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}
