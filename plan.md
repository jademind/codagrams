DONE Initialisiere das Projekt für die Entwicklung einer VSCode Extension (Scaffold, TypeScript, Build/Watch, Lint/Test-Skripte) und richte die Grundstruktur für `src/`, `test/` und Packaging ein.
DONE Installiere und konfiguriere alle benötigten Laufzeit- und Build-Abhängigkeiten inklusive `@mermaid-js/mermaid-cli`, sodass das Rendering ohne manuelle Zusatzinstallation beim Nutzer funktioniert.
DONE Erstelle in `src/` die Modulstruktur mit klaren Schnittstellen für `extension.ts`, `DocumentScanner`, `HashService`, `CacheService`, `MermaidRenderer`, `DecorationManager` und `DebounceController`.
DONE Implementiere in `DocumentScanner` eine line-basierte State-Machine, die alle ```mermaid ... ``` Blöcke inklusive `startLine`, `endLine` und `content` zuverlässig extrahiert.
DONE Implementiere in `HashService` die deterministische Hashbildung pro Mermaid-Block aus Inhalt plus Render-Konfigurationsversion als stabilen Cache-Key.
DONE Implementiere in `CacheService` den dateibasierten Cache unter `extensionStoragePath/cache` mit Existenzprüfung, Lesen/Schreiben und Wiederverwendung von `<hash>.svg`.
DONE Implementiere in `MermaidRenderer` den asynchronen Render-Aufruf über `child_process` zu `mmdc` mit sauberer Fehlerbehandlung und Unterstützung für Abbruchsignale.
DONE Implementiere in `DecorationManager` die Inline-Anzeige mit `TextEditorDecorationType` und positioniere das Diagramm unterhalb des Codeblocks mit expliziter Breite/Höhe.
DONE Ergänze im Renderpfad die Größenberechnung aus dem SVG-`viewBox`, damit die Decoration-Höhe automatisch zum gerenderten Diagramm passt.
DONE Implementiere den `DebounceController`, der Dokumentänderungen puffert, laufende veraltete Render-Jobs abbricht und nur die letzte relevante Ausführung startet.
DONE Verbinde in `extension.ts` die vollständige Pipeline `onDidChangeTextDocument -> debounce -> scan -> hash -> cache/render -> decorate` für ausschließlich geänderte Mermaid-Blöcke.
DONE Verdrahte die Lifecycle-Events `onDidChangeActiveTextEditor`, `onDidChangeTextDocument` und `onDidCloseTextDocument` mit korrektem Setzen und Entfernen der Decorations pro Editor.
DONE Implementiere das Ressourcen-Cleanup für Deaktivierung und Dokumentwechsel (Decorations entsorgen, laufende Jobs stoppen, temporäre Render-Dateien bereinigen).
DONE Erstelle automatisierte Tests für Scanner, Hashing, Caching, Debounce/Cancellation und Pipeline-Orchestrierung inklusive Regressionstests für mehrere Mermaid-Blöcke pro Datei.
DONE Führe Build und Tests auf macOS, Windows und Linux aus, behebe plattformspezifische Probleme bei Pfaden/Prozessaufrufen und dokumentiere die finale Übergabe für Agentic Development.
