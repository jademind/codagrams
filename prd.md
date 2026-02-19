# Product Requirements Document (PRD)

## VSCode Extension: Inline Mermaid Renderer

------------------------------------------------------------------------

# 1. Projektüberblick

## 1.1 Projektname

**Codagrams - a VSCode Mermaid Inline Renderer**

## 1.2 Ziel des Projekts

Ziel ist die Entwicklung einer Visual Studio Code Extension, die
Mermaid-Codeblöcke innerhalb beliebiger textbasierter Dateien
automatisch erkennt, im Hintergrund rendert und das generierte Diagramm
direkt unterhalb des jeweiligen Codeblocks im Editor darstellt.

Die Extension soll: - In bestehenden Text-Editoren (Markdown, JS, TS,
Python, Ruby, C++, etc.) funktionieren - Mermaid-Codeblöcke automatisch
erkennen - Diagramme performant im Hintergrund rendern - Gerenderte
Bilder inline im Editor anzeigen (unterhalb des Codeblocks) - Caching
verwenden, um unnötige Renderprozesse zu vermeiden - Stabil, performant
und wartbar implementiert sein

Die Lösung richtet sich an technische Dokumentationen,
Architektur-Dokumente und Inline-Diagramme in Quelltextdateien.

------------------------------------------------------------------------

# 2. Funktionale Anforderungen

## 2.1 Mermaid-Erkennung

Die Extension soll: - Dokumente auf Mermaid-Codeblöcke scannen -
Folgendes Format erkennen:

    ```mermaid
    <mermaid code>
    ```

    - Mehrere Mermaid-Blöcke pro Dokument unterstützen
    - Änderungen im Dokument erkennen und betroffene Diagramme neu rendern

    ## 2.2 Rendering

    - Mermaid-Code soll im Hintergrund gerendert werden
    - Rendering erfolgt asynchron und debounced
    - Gerenderte Diagramme werden als SVG oder PNG gespeichert
    - Diagramme werden inline unterhalb des Codeblocks angezeigt

    ## 2.3 Caching

    - Für jeden Mermaid-Block wird ein Hash des Inhalts gebildet
    - Wenn ein Diagramm mit gleichem Hash bereits existiert:
      - Kein erneutes Rendering
      - Bild aus Cache verwenden

    ## 2.4 Performance

    - Debounce bei Dokumentänderungen (z.B. 500ms)
    - Rendering nur für geänderte Mermaid-Blöcke
    - Alte Render-Jobs abbrechen (CancellationToken)

    ---

    # 3. Nicht-Funktionale Anforderungen

    - Keine Interaktivität im Inline-Diagramm erforderlich
    - Stabilität bei großen Dokumenten
    - Keine Beeinträchtigung des normalen Editor-Verhaltens
    - Sauberes Ressourcen-Handling (Cleanup von temporären Dateien)
    - Plattformübergreifend (Windows, macOS, Linux)

    ---

    # 4. Technische Umsetzung (High-Level)

    ## 4.1 Rendering-Strategie

    - Verwendung von `@mermaid-js/mermaid-cli` (mmdc)
    - CLI-Aufruf via child_process
    - Ausgabe als SVG

    Vorteile:
    - Stabil
    - Kein eigener Headless-Browser notwendig
    - Gute Qualität
    - Weniger Wartungsaufwand

    ## 4.2 Dokument-Parsing

    Implementierung als Line-basierte State-Machine:

    1. Dokument zeilenweise durchlaufen
    2. Start erkennen: Zeile beginnt mit "```mermaid" (Leerzeichen ignorieren)
    3. Inhalt sammeln
    4. Ende erkennen: "```" wird gefunden (Leerzeichen ignorieren)
    5. Range speichern:
       - Startline
       - Endline
       - Inhalt

    ## 4.3 Externe Abhängigkeiten
    Alle externen Abhängigkeiten müssen mit der Installation der Extension
    vollständig aufgelöst werden. Der Benutzer muss keine weiteren Tools 
    installieren. Dies gilt vor allem für das Rendering von mermaid!

    ---

    # 5. Essentielle technische Details

    ## 5.1 Hashbildung

    Für jeden Mermaid-Block:

    - SHA256 oder SHA1 über den vollständigen Mermaid-Text
    - Hash dient als Cache-Key
    - Optional zusätzlich:
      - Mermaid-Version
      - Render-Konfiguration
      - Theme

    Beispiel:

hash = sha256(mermaidCode + renderConfigVersion)


    ## 5.2 Cache-Struktur

    Speicherort:

`<extensionStoragePath>`{=html}/cache/


    Dateinamen:

`<hash>`{=html}.svg


    Workflow:

    1. Hash berechnen
    2. Prüfen ob Datei existiert
    3. Wenn ja → verwenden
    4. Wenn nein → rendern und speichern

    ## 5.3 Rendering-Workflow

    Pseudo-Flow:

onDidChangeTextDocument → debounce → parse Mermaid blocks → für jeden
Block: → hash bilden → if cache exists: use cached image else: render
image save to cache → decoration setzen


    ## 5.4 Decoration Rendering

    Verwendung von `TextEditorDecorationType` mit:

    - after.contentText = " "
    - textDecoration mit:
      - display: block
      - width
      - height
      - background-image: url(...)
      - background-size: contain

    Wichtig:
    - width und height müssen explizit gesetzt werden
    - Range ist typischerweise Endline des Codeblocks

    ## 5.5 Größenbestimmung

    Optionen:
    - Fixe Standardbreite (z.B. 700px)
    - Höhe aus SVG viewBox ermitteln
    - Alternativ: image-size Package bei PNG

    Empfehlung:
    - SVG bevorzugen
    - viewBox auslesen

    ---

    # 6. Architektur der Extension

    ## 6.1 Hauptkomponenten

    ### 1. Extension Entry (extension.ts)
    - Registrierung von Event-Listenern
    - Activation
    - Cleanup

    ### 2. DocumentScanner
    Verantwortlich für:
    - Finden aller Mermaid-Blöcke
    - Zurückgeben strukturierter Objekte:

{ content: string startLine: number endLine: number } \`\`\`

### 3. HashService

-   Bildet SHA256 Hash
-   Optional Konfigurationsversion berücksichtigen

### 4. CacheService

-   Prüft Existenz von Cache-Dateien
-   Speichert neue Render-Ergebnisse
-   Löscht veraltete Dateien (optional)

### 5. MermaidRenderer

-   Führt mmdc via child_process aus
-   Unterstützt Cancellation
-   Liefert SVG-Pfad zurück

### 6. DecorationManager

-   Erstellt DecorationTypes
-   Setzt Decorations pro Editor
-   Entfernt alte Decorations
-   Aktualisiert nur betroffene Bereiche

### 7. DebounceController

-   Verhindert übermäßiges Rendering
-   Verwaltet laufende Jobs

------------------------------------------------------------------------

# 7. Lebenszyklus

## Aktivierung

-   Extension wird aktiviert bei:
    -   Öffnen eines TextEditors
    -   Öffnen unterstützter Dateien

## Events

-   window.onDidChangeActiveTextEditor
-   workspace.onDidChangeTextDocument
-   workspace.onDidCloseTextDocument

## Cleanup

-   Decorations entfernen bei:
    -   Editorwechsel
    -   Dokument schließen
-   Optional: Cache-Cleanup beim Deactivate

------------------------------------------------------------------------

# 8. Zusammenfassung

Diese Extension erweitert VSCode um die Fähigkeit, Mermaid-Diagramme
direkt im Texteditor inline darzustellen.

Die Architektur basiert auf:

-   Parsing + Hashing
-   Deterministischem Caching
-   Asynchronem Rendering
-   Decorations für Inline-Darstellung
-   Modularer Service-Struktur

Das System ist bewusst nicht interaktiv im Editor, sondern fokussiert
auf stabile und performante visuelle Erweiterung.

------------------------------------------------------------------------
