# ShopAgent visual contract

## Page families

The home page introduces the product and starts a connection. Documentation pages help a reader complete a task or look up a contract. Use different layouts for these jobs.

Use a ShopAgent mark, original diagrams, and project-owned demonstrations. Write ShopAgent copy throughout. Use no unrelated company marks, customer logos, badges, testimonials, or adoption counts.

The values below are implementation targets in CSS pixels at device pixel ratio 1. They define layout acceptance. They are not a claim that a page has already been built or measured.

## Fonts and colors

Self-host licensed Inter for prose and JetBrains Mono for code and home-page display text. Include their license files. Provide system fallbacks. Load only the weights used by the page. Chinese text uses a system CJK fallback. Verify line wrapping in both languages.

| Token                    | Light     | Dark      |
| ------------------------ | --------- | --------- |
| Page background          | `#ffffff` | `#0b0b0b` |
| Home background          | `#fafafa` | `#0b0b0b` |
| Navigation background    | `#f6f6f7` | `#151515` |
| Main text                | `#202223` | `#f5f5f5` |
| Secondary text           | `#44474a` | `#b7b7b7` |
| Muted text               | `#6d7175` | `#a0a0a0` |
| Border                   | `#d2d5d8` | `#333333` |
| Documentation link       | `#475f91` | `#a9c4ff` |
| Active navigation marker | `#008060` | `#56d6ae` |
| Code background          | `#23393d` | `#172c30` |
| Code text                | `#d9f4f4` | `#d9f4f4` |

Use dark mode by default on the home page and light mode by default in documentation. An explicit choice overrides both defaults. Apply that choice before paint. Verify text contrast rather than assuming these tokens pass in every combination.

## Home layout

At a 1440-pixel viewport, reserve approximately 290 pixels for a left navigation rail. Start main content at x=306. Keep 24 pixels of space at the right edge. Set the rail width to 20 percent with a 232-pixel minimum and a 290-pixel maximum.

Place the ShopAgent mark at the top left. Put the repository link at the top right. Stack navigation links below the mark with 32-pixel rows. Use bracketed navigation indices as part of the rail. Keep article section titles in sentence case.

Start the headline at y=70. Use 58-pixel monospace text, a 61-pixel line height, normal weight, and tight tracking. Limit the headline to two lines. Place an 18-pixel introduction below it with a 25-pixel line height. Place the main connection actions after the introduction.

Use the following section order:

1. Product headline, introduction, and connection actions.
2. Two side-by-side demonstration panels for MCP and CLI.
3. A brief explanation of ShopAgent and its business flow.
4. Product data and extraction.
5. A link to evaluation evidence and limits.
6. Connection links and footer.

Each demonstration panel has a flat dark media area and one linked title below it. Use square corners and a one-pixel border when needed. Align the linked titles across the two panels.

Show recorded tool input and output in the MCP panel. Show a validated repository command and its result in the CLI panel. A play button can advance a bounded recorded sequence. It never calls a business API. Include pause, restart, and a text equivalent. Use a static frame when reduced motion is enabled.

Below the panels, use a narrow section-title column and a wider prose column. Separate major sections with a one-pixel line and 64 to 80 pixels of vertical space. Keep scores and their methods together on the evaluation page. Do not create a large grid of decorative statistic cards.

Primary actions use a flat foreground fill and opposite-color text. Secondary actions use a neutral fill or an underlined text link. Use 36-pixel visual button height on desktop, 14-pixel text, and 12 to 16 pixels of horizontal padding. Provide a 44-pixel hit area for touch.

## Documentation layout

Use a 48-pixel sticky header. Its contents align vertically at the center. Place the ShopAgent Docs mark on the left. Place Guides, Tools, and CLI navigation in the middle. Put search, theme, language, and repository controls on the right.

At 1440 pixels, use a 284-pixel left navigation column. Start the article at x=340 and end at x=1368. The space between the sidebar and article is 56 pixels. Let the article width fill the remaining space. Keep those dimensions stable between guide pages.

The sidebar starts below the header. Use an eight-pixel outer inset, a light neutral fill, and eight-pixel outer corners. Its filter has 16-pixel inner insets. Group headings use sentence case and identify navigation categories. The filter is 32 pixels high. Navigation text is 14 pixels with a 20-pixel line height. Rows are at least 32 pixels high.

Group navigation by the topics in `content.md`. Keep the current page visible. Mark it with a white or dark raised fill, a three-pixel colored line, and `aria-current`. A group control reports its expanded state. Do not use color alone for the current item.

Use a 32-pixel article title, 40-pixel line height, and weight 600. Put the title 32 pixels below the header. Use 24/28 pixels for section headings, 20/28 for subsections, and 16/24 for prose. Keep paragraph gaps at 16 pixels. Use a 56 to 64-pixel gap before a new major section.

The documentation landing page has one title, one short introduction, and links grouped by task. Use compact outlined entry panels only for the main connection paths. No full-screen hero or repeated marketing blocks appear inside articles.

Tool reference entries use a two-column area on wide screens. Put descriptions and fields on the left. Put examples and responses on the right. At 1440 pixels, each column is approximately 498 pixels wide with a 32-pixel gap. Example blocks may remain sticky below the header while their tool section is visible. Stop that behavior at the end of the section.

Guide pages use one article flow. Put code beside the corresponding step when the step fits a two-column section. Keep code below prose on narrow screens. Do not add an empty right-hand table of contents.

## Component details

| Component       | Contract                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Article actions | Put Copy page and View source beside or below the title. Use 14-pixel text and compact icons. Copy page copies published Markdown. It never includes hidden metadata.                  |
| Heading link    | Show a small link icon on hover or focus. Copy or open a stable fragment. Apply a scroll offset for the sticky header.                                                                 |
| Code block      | Use one 32-pixel title or tab row, eight-pixel outer corners, 14/20-pixel monospace text, and 12-pixel content padding. Keep overflow inside the block.                                |
| Copy control    | Use a 32-pixel visual square with an accessible name. Enlarge its touch hit area. Show a check and Copied for 1.5 seconds after success.                                               |
| Code tabs       | Use one 32-pixel row with the copy control. Mark the active tab with text and an underline. The active label appears once. Arrow keys change focus. Enter or Space selects a tab.      |
| Inline code     | Use 13 to 14-pixel monospace text, a one-pixel border, a three-pixel radius, and two to four pixels of horizontal padding.                                                             |
| Field row       | Show name, type, required state, description, and default. Put limits beside the corresponding field. Do not hide essential fields in collapsed panels.                                |
| Table           | Use a one-pixel outer border, eight-pixel outer corners, 14/21-pixel text, and 12-pixel cell padding. Use a neutral header fill. Scroll horizontally within its container when needed. |
| Notice          | Use only for a necessary instruction or qualification. Use a thin border and restrained tint. Show demo conditions once at the point where they matter.                                |
| Search dialog   | Use a 640-pixel maximum width, a 48-pixel input row, and a scrollable result list. Keep the input label available to assistive technology.                                             |
| Search result   | Show title, section, and one short matching excerpt. Show visible keyboard focus. An empty result gives a direct suggestion to change the query.                                       |
| Footer          | Keep repository, documentation, source-data attribution, and license links. Use text links and a one-pixel separator.                                                                  |

Use a two-pixel visible focus outline with a two-pixel offset. Hover colors must not move geometry. Use 120 to 180 ms for color and opacity transitions. Do not animate article position or content height. Disable nonessential transitions when reduced motion is enabled.

No interface element offers an AI assistant, account registration, theme gallery, ratings submission, or live API execution. Those functions are outside this release.

## Responsive rules

| Width                | Home                                                                                                     | Documentation                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| At least 1200 pixels | Keep the side rail and two demonstration panels. Use the split lower sections.                           | Keep the 284-pixel sidebar. Reference text and examples use two columns.                                                      |
| 768 to 1199 pixels   | Keep a 232-pixel rail only while both content panels remain readable. Otherwise use the compact header.  | Use a 232-pixel sidebar. Stack reference columns before code or fields become clipped.                                        |
| Below 768 pixels     | Use a 56-pixel header and 24-pixel page gutters. Stack demonstration panels. Use a 36/40-pixel headline. | Use a 48-pixel header and 24-pixel page gutters. Show navigation in a drawer. Use a 26/32-pixel title and one article column. |
| 320 pixels           | Reduce page gutters to 16 pixels. Keep every action readable.                                            | Reduce page gutters to 16 pixels. Put article actions on a separate row.                                                      |

The mobile navigation drawer traps focus, closes with Escape or the close button, and returns focus to its trigger. Opening the drawer does not reset the article scroll position. Selecting a link closes it.

Keep body text at least 16 pixels on mobile. Keep touch targets at least 44 by 44 pixels. Long operation names and URLs wrap. Code and tables scroll within their own containers. The document itself has no horizontal overflow.

## Visual acceptance

Capture home, documentation landing, a connection article, and a tool reference at 1440 by 1000, 1024 by 768, 768 by 1024, 390 by 844, and 320 by 800. Use device pixel ratio 1 and the same loaded fonts.

Also capture dark mode, search results, empty search, expanded mobile navigation, selected code tabs, copy feedback, and visible keyboard focus. For animated demonstrations, capture start, intermediate, and completed frames. Check the reduced-motion frame.

Use the isolated [interface preview](./prototype/README.md) to review the layout and interactions. Preview screenshots are under `.local/spec11/preview/`. They become an accepted design reference only after user review. Capture a separate production baseline after integration and verification.

Compare later renders with this contract and the reviewed baseline. Check coordinates, widths, spacing, wrapping, borders, icon alignment, and control states. Allow up to two pixels of geometry variation for fractional layout. Do not use that tolerance to change column widths, type sizes, or spacing scales. Text content and font rendering are reviewed separately from pixel differences.

Save screenshots and measurement output under `.local/spec11/`. Record which browser, viewport, font, theme, and page produced each image. A passing build alone does not satisfy visual acceptance.
