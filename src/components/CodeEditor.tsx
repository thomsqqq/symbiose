import { useEffect, useMemo, useRef } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { setDiagnostics, type Diagnostic } from "@codemirror/lint";
import { showMinimap } from "@replit/codemirror-minimap";
import { tags as t } from "@lezer/highlight";
import { formatLuau, luau, luauCompletions } from "../lib/luau";
import { useStore, type Pane } from "../lib/store";

const tint = (pct: number) => `color-mix(in srgb, var(--color-tint) ${pct}%, transparent)`;
const accent = (pct: number) => `color-mix(in srgb, var(--color-accent) ${pct}%, transparent)`;

const theme = EditorView.theme({
  "&": { height: "100%", color: "var(--color-fg)", backgroundColor: "transparent", fontSize: "var(--editor-size, 13px)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.55", overflow: "auto" },
  ".cm-content": { padding: "12px 0 24px", caretColor: "var(--color-fg)" },
  ".cm-line": { padding: "0 16px 0 4px" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--syn-gutter)" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 14px 0 16px", minWidth: "52px" },
  ".cm-activeLine": { backgroundColor: tint(3.5) },
  ".cm-activeLineGutter": { backgroundColor: tint(3.5), color: "var(--color-fg)" },
  ".cm-cursor": { borderLeftColor: "var(--color-fg)", borderLeftWidth: "1.5px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: accent(26),
  },
  "&.cm-focused .cm-matchingBracket": { backgroundColor: tint(10), outline: "none" },
  ".cm-selectionMatch": { backgroundColor: tint(8) },
  ".cm-searchMatch": { backgroundColor: accent(22), borderRadius: "2px" },
  ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: accent(48) },
  ".cm-snippetField": { backgroundColor: tint(8) },

  // Errors reported by the console
  ".cm-lintRange-error": {
    backgroundImage: "none",
    textDecoration: "underline wavy var(--color-err)",
    textDecorationSkipInk: "none",
    textUnderlineOffset: "3px",
  },
  ".cm-lintRange-warning": {
    backgroundImage: "none",
    textDecoration: "underline wavy var(--color-warn)",
    textDecorationSkipInk: "none",
    textUnderlineOffset: "3px",
  },
  ".cm-tooltip-lint": { padding: "0" },
  ".cm-diagnostic": { padding: "6px 8px", marginLeft: "0", fontFamily: "var(--font-sans)", fontSize: "12px", color: "var(--color-fg)" },
  ".cm-diagnostic-error": { borderLeft: "2px solid var(--color-err)" },
  ".cm-diagnostic-warning": { borderLeft: "2px solid var(--color-warn)" },

  // Search panel (Ctrl+F)
  ".cm-panels": { backgroundColor: "transparent", color: "var(--color-fg-2)" },
  ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--color-line)" },
  ".cm-search": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "4px 8px",
    padding: "8px 36px 8px 8px",
    fontFamily: "var(--font-sans)",
    fontSize: "12px",
  },
  ".cm-search br": { display: "none" },
  ".cm-textfield": {
    height: "28px",
    padding: "0 8px",
    margin: "0",
    border: "none",
    borderRadius: "6px",
    backgroundColor: "var(--color-raised)",
    color: "var(--color-fg)",
    fontSize: "13px",
    fontFamily: "var(--font-sans)",
  },
  ".cm-button": {
    height: "28px",
    padding: "0 8px",
    margin: "0",
    border: "none",
    borderRadius: "6px",
    backgroundImage: "none",
    backgroundColor: "var(--color-raised)",
    color: "var(--color-fg-2)",
    fontSize: "12px",
    fontFamily: "var(--font-sans)",
    textTransform: "capitalize",
  },
  ".cm-button:hover": { color: "var(--color-fg)" },
  ".cm-search label": { display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", textTransform: "capitalize" },
  ".cm-search input[type=checkbox]": { accentColor: "var(--color-accent)", margin: "0" },
  ".cm-panel.cm-search [name=close]": {
    top: "8px",
    right: "8px",
    width: "28px",
    height: "28px",
    borderRadius: "6px",
    color: "var(--color-fg-3)",
    fontSize: "18px",
  },

  // Completion list
  ".cm-tooltip": {
    backgroundColor: "var(--color-pop)",
    border: "1px solid var(--color-line-strong)",
    borderRadius: "8px",
    boxShadow: "var(--shadow-pop)",
    overflow: "hidden",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-mono)", fontSize: "12px", maxHeight: "220px", padding: "4px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "0 8px", lineHeight: "24px", borderRadius: "4px", color: "var(--color-fg-2)" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--color-raised-2)", color: "var(--color-fg)" },
  ".cm-completionIcon": { display: "none" },
  ".cm-completionDetail": { fontStyle: "normal", color: "var(--color-fg-3)", marginLeft: "12px" },
  ".cm-completionMatchedText": { textDecoration: "none", color: "var(--color-accent)" },

  // Minimap
  ".cm-minimap-gutter": { backgroundColor: "transparent", borderLeft: "1px solid var(--color-line)" },
  ".cm-minimap-overlay": { backgroundColor: tint(8) },
});

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: "var(--syn-keyword)", fontWeight: "500" },
  { tag: [t.standard(t.variableName), t.atom, t.bool, t.null], color: "var(--syn-builtin)" },
  { tag: [t.function(t.variableName), t.typeName], color: "var(--syn-function)" },
  { tag: t.string, color: "var(--syn-string)" },
  { tag: t.number, color: "var(--syn-number)" },
  { tag: t.comment, color: "var(--syn-comment)", fontStyle: "italic" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "var(--color-fg-2)" },
]);

const minimapOn = showMinimap.compute([], () => ({
  create: () => ({ dom: document.createElement("div") }),
  displayText: "blocks" as const,
  showOverlay: "always" as const,
}));

function cursorOf(state: EditorState) {
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  return [line.number, head - line.from + 1] as const;
}

/**
 * One editor showing `fileId`. Two can be mounted at once (split view); each
 * keeps its own undo history per file, and both follow the script's content.
 * Execute, Save and the other commands are global shortcuts, not editor keys.
 */
export default function CodeEditor({ fileId, pane }: { fileId: string; pane: Pane }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const states = useRef(new Map<string, EditorState>());
  const current = useRef<string | null>(null);
  const file = useRef(fileId);
  file.current = fileId;

  const content = useStore((s) => s.files.find((f) => f.id === fileId)?.content ?? "");
  const name = useStore((s) => s.files.find((f) => f.id === fileId)?.name ?? "");
  const wordWrap = useStore((s) => s.settings.wordWrap);
  // Two editors side by side are too narrow to spare room for a minimap.
  const showMap = useStore((s) => s.settings.minimap && s.splitId === null);
  const fontSize = useStore((s) => s.settings.fontSize);
  const jump = useStore((s) => s.jump);
  const command = useStore((s) => s.editorCmd);
  const logs = useStore((s) => s.logs);

  const setup = useMemo(() => {
    const wrap = new Compartment();
    const minimap = new Compartment();
    const extensions = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      highlightSelectionMatches(),
      history(),
      drawSelection(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      indentUnit.of("    "),
      EditorState.tabSize.of(4),
      luau,
      syntaxHighlighting(highlight),
      autocompletion({ override: luauCompletions, icons: false }),
      search({ top: true }),
      theme,
      wrap.of([]),
      minimap.of([]),
      keymap.of([
        ...closeBracketsKeymap,
        ...completionKeymap,
        ...searchKeymap,
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.domEventHandlers({
        focus: (_, v) => {
          const store = useStore.getState();
          store.setFocusPane(pane);
          store.setCursor(...cursorOf(v.state));
        },
      }),
      EditorView.updateListener.of((update) => {
        const store = useStore.getState();
        if (update.docChanged) store.setContent(file.current, update.state.doc.toString());
        if ((update.selectionSet || update.docChanged) && update.view.hasFocus) store.setCursor(...cursorOf(update.state));
      }),
    ];
    return { wrap, minimap, extensions };
  }, [pane]);

  useEffect(() => {
    view.current = new EditorView({ parent: host.current! });
    return () => {
      view.current?.destroy();
      view.current = null;
      current.current = null;
    };
  }, []);

  // One EditorState per file, so undo history and cursor survive tab switches.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    if (current.current) states.current.set(current.current, v.state);
    v.setState(states.current.get(fileId) ?? EditorState.create({ doc: content, extensions: setup.extensions }));
    current.current = fileId;
    if (pane === useStore.getState().focusPane) {
      useStore.getState().setCursor(...cursorOf(v.state));
      v.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileId]);

  // Content changed from outside this editor: Clear, a restored version, or the other pane.
  useEffect(() => {
    const v = view.current;
    if (!v || current.current !== fileId) return;
    if (v.state.doc.toString() !== content) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: content } });
    }
  }, [content, fileId]);

  // Compartments belong to a state, so re-apply them whenever the file changes.
  useEffect(() => {
    view.current?.dispatch({
      effects: [
        setup.wrap.reconfigure(wordWrap ? EditorView.lineWrapping : []),
        setup.minimap.reconfigure(showMap ? minimapOn : []),
      ],
    });
  }, [wordWrap, showMap, fileId, setup]);

  useEffect(() => {
    host.current?.style.setProperty("--editor-size", `${fontSize}px`);
    view.current?.requestMeasure();
  }, [fontSize]);

  // Console errors jump here.
  useEffect(() => {
    const v = view.current;
    if (!v || !jump || pane !== "main" || jump.id !== current.current) return;
    const line = v.state.doc.line(Math.min(Math.max(1, jump.line), v.state.doc.lines));
    v.dispatch({ selection: { anchor: line.from }, effects: EditorView.scrollIntoView(line.from, { y: "center" }) });
    v.focus();
  }, [jump, pane]);

  // Warnings and errors the console attributes to this script are underlined on their line.
  useEffect(() => {
    const v = view.current;
    if (!v || current.current !== fileId) return;
    const base = name.replace(/\.[^.]+$/, "");
    const seen = new Set<string>();
    const found: Diagnostic[] = [];
    for (const l of logs) {
      if (!l.source || (l.level !== "error" && l.level !== "warn")) continue;
      if (l.source.file !== base && l.source.file !== name) continue;
      if (l.source.line < 1 || l.source.line > v.state.doc.lines || seen.has(l.text)) continue;
      seen.add(l.text);
      const line = v.state.doc.line(l.source.line);
      const indent = line.text.length - line.text.trimStart().length;
      if (line.from + indent >= line.to) continue;
      found.push({
        from: line.from + indent,
        to: line.to,
        severity: l.level === "error" ? "error" : "warning",
        message: l.text.replace(/^[\w-]+:\d+:\s*/, ""),
      });
    }
    v.dispatch(setDiagnostics(v.state, found));
  }, [logs, name, fileId]);

  // Format: only the pane that has the keyboard answers.
  useEffect(() => {
    const v = view.current;
    if (!v || !command || command.name !== "format" || useStore.getState().focusPane !== pane) return;
    const before = v.state.doc.toString().split("\n");
    const after = formatLuau(before.join("\n")).split("\n");
    const changes = [];
    let pos = 0;
    for (let i = 0; i < before.length; i++) {
      if (before[i] !== after[i]) changes.push({ from: pos, to: pos + before[i].length, insert: after[i] });
      pos += before[i].length + 1;
    }
    if (changes.length) v.dispatch({ changes });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  return <div ref={host} className="selectable min-h-0 min-w-0 flex-1 cursor-text" />;
}
