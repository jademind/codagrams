# Codagrams

Codagrams renders Mermaid code blocks directly inside your editor, so diagrams stay next to the text you write.

## Why Codagrams

- Works in your normal writing flow without switching to a separate preview.
- Automatically renders Mermaid blocks when you open, switch to, or save a file.
- Reuses cached diagrams for fast updates.
- Shows a clear inline hint if a Mermaid block cannot be rendered.

## Mermaid Example

### Input in your file

````markdown
```mermaid
graph TD
  A[Open file] --> B[Scan Mermaid block]
  B --> C[Render or load from cache]
  C --> D[Show diagram inline]
```
````

### Rendered result (example)

<img alt="Rendered Mermaid Diagram" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5MDAiIGhlaWdodD0iNDIwIiB2aWV3Qm94PSIwIDAgOTAwIDQyMCIgcm9sZT0iaW1nIiBhcmlhLWxhYmVsPSJSZW5kZXJlZCBNZXJtYWlkIEV4YW1wbGUiPgogIDxkZWZzPgogICAgPHN0eWxlPgogICAgICAuYmcgeyBmaWxsOiAjZjhmYmZmOyB9CiAgICAgIC5ub2RlIHsgZmlsbDogI2ZmZmZmZjsgc3Ryb2tlOiAjMmE1YjllOyBzdHJva2Utd2lkdGg6IDI7IHJ4OiAxMDsgfQogICAgICAudGV4dCB7IGZvbnQtZmFtaWx5OiAtYXBwbGUtc3lzdGVtLCBCbGlua01hY1N5c3RlbUZvbnQsICdTZWdvZSBVSScsIHNhbnMtc2VyaWY7IGZvbnQtc2l6ZTogMjBweDsgZmlsbDogIzFhMmEzYTsgfQogICAgICAuYXJyb3cgeyBzdHJva2U6ICMyYTViOWU7IHN0cm9rZS13aWR0aDogMzsgZmlsbDogbm9uZTsgbWFya2VyLWVuZDogdXJsKCNtKTsgfQogICAgICAudGl0bGUgeyBmb250LWZhbWlseTogLWFwcGxlLXN5c3RlbSwgQmxpbmtNYWNTeXN0ZW1Gb250LCAnU2Vnb2UgVUknLCBzYW5zLXNlcmlmOyBmb250LXNpemU6IDI0cHg7IGZpbGw6ICMxNjM4NWY7IGZvbnQtd2VpZ2h0OiA2MDA7IH0KICAgIDwvc3R5bGU+CiAgICA8bWFya2VyIGlkPSJtIiBtYXJrZXJXaWR0aD0iMTAiIG1hcmtlckhlaWdodD0iMTAiIHJlZlg9IjgiIHJlZlk9IjMiIG9yaWVudD0iYXV0byI+CiAgICAgIDxwYXRoIGQ9Ik0wLDAgTDgsMyBMMCw2IFoiIGZpbGw9IiMyYTViOWUiIC8+CiAgICA8L21hcmtlcj4KICA8L2RlZnM+CgogIDxyZWN0IGNsYXNzPSJiZyIgeD0iMCIgeT0iMCIgd2lkdGg9IjkwMCIgaGVpZ2h0PSI0MjAiIC8+CiAgPHRleHQgY2xhc3M9InRpdGxlIiB4PSI0MCIgeT0iNDIiPkNvZGFncmFtcyBNZXJtYWlkIFJlbmRlcmluZyBGbG93PC90ZXh0PgoKICA8cmVjdCBjbGFzcz0ibm9kZSIgeD0iNDAiIHk9IjEyMCIgd2lkdGg9IjE4MCIgaGVpZ2h0PSI3MCIgLz4KICA8dGV4dCBjbGFzcz0idGV4dCIgeD0iNzYiIHk9IjE2NCI+T3BlbiBmaWxlPC90ZXh0PgoKICA8cmVjdCBjbGFzcz0ibm9kZSIgeD0iMjcwIiB5PSIxMjAiIHdpZHRoPSIyNDAiIGhlaWdodD0iNzAiIC8+CiAgPHRleHQgY2xhc3M9InRleHQiIHg9IjI5OCIgeT0iMTY0Ij5TY2FuIE1lcm1haWQgYmxvY2s8L3RleHQ+CgogIDxyZWN0IGNsYXNzPSJub2RlIiB4PSI1NjAiIHk9IjEyMCIgd2lkdGg9IjI4MCIgaGVpZ2h0PSI3MCIgLz4KICA8dGV4dCBjbGFzcz0idGV4dCIgeD0iNTg4IiB5PSIxNjQiPlJlbmRlciBvciBsb2FkIGZyb20gY2FjaGU8L3RleHQ+CgogIDxyZWN0IGNsYXNzPSJub2RlIiB4PSIzMjAiIHk9IjI3MCIgd2lkdGg9IjI2MCIgaGVpZ2h0PSI3MCIgLz4KICA8dGV4dCBjbGFzcz0idGV4dCIgeD0iMzU4IiB5PSIzMTQiPlNob3cgZGlhZ3JhbSBpbmxpbmU8L3RleHQ+CgogIDxwYXRoIGNsYXNzPSJhcnJvdyIgZD0iTTIyMCAxNTUgTDI3MCAxNTUiIC8+CiAgPHBhdGggY2xhc3M9ImFycm93IiBkPSJNNTEwIDE1NSBMNTYwIDE1NSIgLz4KICA8cGF0aCBjbGFzcz0iYXJyb3ciIGQ9Ik03MDAgMTkwIEM3MDAgMjQwLCA2MjAgMjU1LCA1ODAgMjkwIiAvPgo8L3N2Zz4K" />

## Quick Start

1. Install **Codagrams**.
2. Open any text-based file (for example JavaScript, Python or Markdown).
3. Add a Mermaid fenced block.
4. Save the file.
5. The diagram appears inline below the block.

## Display Options

- `codagrams.showDiagrams`: Show or hide inline diagrams.
- `codagrams.renderFormat`: Select `svg` or `png` rendering.
- `codagrams.imageWidth`: Configure inline diagram width in pixels.
- `codagrams.debugLogs`: Enable detailed diagnostic logs (off by default).
- Quick toggle in status bar: click `Codagrams` (`eye` / `eye-closed`) to show or hide all inline diagrams.
- Hover any rendered diagram and click **Open rendered diagram in split pane** to open it in a separate tab with image controls (zoom, etc.).

- `Codagrams: Toggle Diagrams`
- `Codagrams: Show Diagrams`
- `Codagrams: Hide Diagrams`

## Notes for Users

- Rendering happens locally on your machine.
- If a Mermaid block is invalid, Codagrams shows an inline warning with a link to Mermaid syntax docs.
