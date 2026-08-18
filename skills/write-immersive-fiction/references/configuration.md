# Scene Configuration

Use this reference to resolve meaningful choices without turning every request into a questionnaire. Infer stable defaults from the supplied text; ask only about a choice whose alternatives would produce materially different authorship.

## Control surface

| Axis | Useful choices | Default when absent |
| --- | --- | --- |
| Authorship | novel, interactive, directed scene | novel for prose continuation; interactive for roleplay |
| Scope | beat, scene, chapter, montage bridge | one complete scene |
| Viewpoint | first person, close third, objective, rotating limited | close third with one focal character per scene |
| Narrative distance | intimate, balanced, observant | balanced-close |
| Pace | contemplative, even, urgent, adaptive | adaptive |
| Paragraph shape | compact, balanced, expansive, syncopated | syncopated by scene pressure |
| Dialogue weight | low, balanced, dialogue-led | driven by scene function, not a fixed percentage |
| Plot focus | daily life, romance, career, mystery, ensemble | follow the user's active thread |
| Emotional temperature | restrained, even, intense | inherit the preceding scene |
| Relationship mode | slow burn, playful friction, established intimacy, rupture, repair | preserve the established stage |
| Ending | handoff, concrete image, turn, soft closure, montage exit | handoff for interactive; concrete turn for novel |
| Language | Chinese only, bilingual dialogue, locale-specific speech | natural Chinese |
| Extras | recap, state ledger, cast, seeds, branches | off |

Do not force a requested word count when it would cut a sentence or local beat in half. Treat a target as a range unless the user explicitly requires an exact limit.

## Authorship boundaries

### Novel mode

Write the protagonist's small connective behavior when needed for fluent prose. Preserve user-specified dialogue and actions. Reserve these for the user unless explicitly directed:

- a major moral or strategic decision;
- consent to a consequential act;
- a relationship commitment or breakup;
- a sudden change of allegiance;
- a revelation about the protagonist's private history.

### Interactive mode

Write only what the player can perceive, plus non-player actions and viewpoint-appropriate narration. Do not manufacture the player's internal state. Stop after the world or another character creates a meaningful response opportunity.

### Directed scene mode

Treat listed beats and destination as fixed. Keep path, staging, dialogue wording, and local reactions flexible unless the user also fixed them. Earn the destination through visible causes.

## Pace selection

- Use **contemplative** pacing for observation, grief, intimacy, discovery, or a relationship threshold. Slow only around details that carry meaning.
- Use **even** pacing for daily interaction and information exchange. Alternate action, dialogue, and short reflection.
- Use **urgent** pacing for danger, confrontation, pursuit, or time pressure. Shorten clauses and reduce reflective detours.
- Use **adaptive** pacing by default. Expand decisive moments, compress logistics, and montage repeated or low-value activity.

## Optional output blocks

Enable an extra only when requested or when the user has already established it as part of the product contract.

### Compact recap

Keep it factual:

- time span and location;
- what changed;
- new facts or unresolved consequences;
- no praise, theme explanation, or prediction presented as fact.

### Continuity ledger

Use the companion continuity-audit skill's state-ledger format when the user wants persistent tracking.

### Foreshadowing seeds

Record only intentional unresolved signals. Use one to three entries. Distinguish a planted clue from ordinary scene detail, and do not predetermine its resolution.

### Branches

Offer branches only for interactive fiction. Make each option:

- actionable by a named character;
- meaningfully different in strategy or risk;
- free of guaranteed outcomes;
- consistent with what that character knows.

### Time or location header

Use a header only if the story already tracks time precisely. Derive it from canon; never invent a date, weekday, weather, or quotation merely to fill the format.

## Style selection

Select one base profile and, at most, one modifier from [style-profiles.md](style-profiles.md). State the choice only if the user asks for a plan or alternatives. Otherwise apply it silently.

