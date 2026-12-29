# Benchmark: K-Beauty Routine & INCI Checker

Research date: 2026-12-29. Live baseline: https://jinkimshcn.github.io/kbeauty-local/

This note compares the local tool with popular free tools that do the same jobs: AM/PM routine planning and/or pasting a public INCI list. Competitor names and URLs appear here for research only. The product UI does not copy competitor text, code, images, icons, logos, or brand names.

## Competitors

| Tool | URL | Why it is in the set |
| --- | --- | --- |
| INCIDecoder (decode tool) | https://incidecoder.com/decode-inci | Long-running free INCI paste/photo decoder; high search visibility for ingredient-list checks |
| CosDNA Analyze Cosmetics | https://www.cosdna.com/eng/ingredients.php | Long-running free paste-in ingredient analyzer; widely cited in K-beauty ingredient searches |
| SkinSort | https://skinsort.com/ | High-traffic free product/ingredient lookup plus routine planning |
| Skincarisma | https://www.skincarisma.com/ | Free ingredient analyzer with search/paste as the first action and a routine path |
| Skinuse Routine Builder | https://skinuse.com/routine | Free AM/PM routine builder with an explicit example-load action |

Capture notes: INCIDecoder, Skinuse, and SkinSort/Skincarisma mobile first screens loaded in Chromium. CosDNA, SkinSort desktop, and Skincarisma desktop returned a bot-check page, so those rows use the public page structure (search/paste box, primary analyze action, result table or score) plus the mobile captures that did load.

## Comparison

| Criterion | INCIDecoder | CosDNA | SkinSort | Skincarisma | Skinuse | This tool (before) |
| --- | --- | --- | --- | --- | --- | --- |
| First-screen message | Short decode promise; search or paste is the page | Search-first home; analyze page is a paste box | Benefit headline plus a search/paste field | Benefit headline plus a search/paste field and Analyze | Benefit headline: build AM/PM, then start from the shelf or an example | Product name plus a feature list. Promise is implied, not stated as a visitor benefit |
| First action | Upload or paste, then Analyze. One job, one box | Paste list, then Start Analysis | Search/paste on the first screen | Search/paste plus Analyze on the first screen | Add a step, or load an example | Add-step form is the visual center. Sample load exists but looks secondary |
| Built-in example | Decode page is empty until the visitor pastes | Analyze page is empty until paste | Search field is empty; catalog browsing is the fallback | Homepage can show a worked example result | “Try an example” fills Morning/Night | Sample buttons exist on Routine and INCI, labeled as generic sample loads |
| Trust signals | Free web tool; login optional | Free; ads/account optional | Privacy/independent claims on the marketing page | No-paid-placement claim; informational disclaimer | Browser-saved note plus educational disclaimer | Strong: 100% browser-local, no trackers, no sign-up, visible medical disclaimer |
| Result presentation | Ingredient-by-ingredient breakdown after Analyze | Table of function and rating columns | Score plus ingredient roles | Score plus ingredient chips | Ordered Morning/Night lists with pairing flags | Routine list and INCI groups are clear on desktop; mobile result sits below the form |
| Mobile 390×844 | Decode controls stay in one column and remain tappable | Paste/analyze pattern is a single column | Headline and search field occupy the first screen | Headline, search, Analyze occupy the first screen | Headline and start card appear; signup chrome competes | Disclaimer, header, pills, and 2×2 tabs consume most of the first screen; empty result is below the fold |
| Visual polish | Sparse, high-contrast, one task | Dated but task-obvious | Marketing-polished, search-led | Consumer-app polish, large tap targets | Card layout, clear empty states | Consistent dark theme and 44px targets; reads as an admin form more than a consumer tool |

## What competitors do well (structure only)

- One job on the first screen: a headline that says the outcome, then the control that starts it.
- A paste box or search field large enough to be the obvious next step.
- An example or sample path that fills a real result without setup.
- Result cards grouped under a short summary line.
- Empty states that say what to do next, not only that the list is empty.
- Mobile layouts that keep the first action and the first result in the same scroll view.

## What this tool already does well

- Combined routine builder, PAO countdown, and INCI paste checker in one local page.
- Privacy badges in the header, no signup, no tracking.
- Exact non-medical disclaimer at the top and in the footer.
- Sample routine and sample INCI already exist in the product.
- Desktop two-column layout shows form and result together.
- 44px tap targets and visible focus styles.

## What we lacked

1. **First-screen message.** The h1 is the product name. The subhead lists features. A visitor cannot tell the 3-second benefit: plan AM/PM steps, track PAO, paste an INCI list, all in this browser.
2. **First action.** “Load Generic Sample Routine” is a gray secondary button. The teal primary action is “Add step”, which asks for work before showing value.
3. **Example path.** Samples exist, but they are not labeled as a try-it action, and they are missing from empty states.
4. **Mobile result.** After loading a sample, the 390×844 viewport still shows the add-step form. The filled routine and INCI groups sit below the fold.
5. **Empty and error states.** Empty copy is a single muted sentence. The result area does not look like a result panel until data exists.
6. **Header density on mobile.** Disclaimer + brand + three pills + four tabs push the tool itself down.

## What we changed

Mapped to the gaps above:

1. Rewrote the header subhead into a benefit sentence: plan AM/PM steps, track PAO dates, and paste an INCI list, saved only in this browser.
2. Made **Try an example** the single example entry on each tool. It loads the sample and shows the result immediately. Extra empty-state and duplicate sample buttons were removed. Existing sample button ids stayed in place for Routine, PAO, and INCI.
3. Empty states now point to that one example button instead of repeating it.
4. On viewports 820px and below, moved the result card above the form. After a result appears, the output panel is brought into view with `scrollIntoView`. Copy routine / Copy inventory / Copy results sit in the result header so the result and the copy action share one screen.
5. Tightened mobile header spacing, raised body/input type to 16px, and restyled empty/error/result panels (summary line, dashed empty card, clearer result heading).
6. Left privacy badges, disclaimer wording, Gumroad CTA count/URLs, sister-tool links, CSP, and English-only UI unchanged.

## Guardrails kept

- 100% browser-local; no new network calls, fonts, trackers, or cookies.
- No competitor names or copied competitor UI in `index.html` or `src/`.
- Medical-claim-free wording and the existing disclaimer text.
- English-only UI; no language toggle.
- Gumroad CTAs remain the existing result and footer starter links only.
