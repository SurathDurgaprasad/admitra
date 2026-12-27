# Native review register

Every Telugu string in this project is listed here with the status **needs native-speaker review**.
None of it has been checked by a native Telugu speaker yet. The template phrases and sample-brief
translations were machine-written (by an AI coding assistant, not a native speaker), and generated outputs inherit any errors.

How to use: a native speaker reads each Telugu text against the intended English meaning, corrects the
source (phrases.js or the brief), regenerates the examples, and changes the status in this file
(for example to "approved by <reviewer initials>, <date>"). Regenerate with `npm run native-review`.

Totals: 18 template phrases, 12 sample/fixture brief strings, 35 other source/test strings, 27 generated example lines (92 rows).

## 1. Template phrase catalog

These are reused in every generated ad. Placeholders in braces are filled from the brief.

| File | Key | Telugu text | Intended English meaning | Status |
|------|-----|-------------|--------------------------|--------|
| src/templates/phrases.js | hook.friendly | మీ కోసం ఒక మంచి వార్త! | Good news for you! | needs native-speaker review |
| src/templates/phrases.js | hook.festive | పండుగ సందడి మొదలైంది! | The festive buzz has begun! | needs native-speaker review |
| src/templates/phrases.js | hook.premium | ప్రత్యేకంగా మీ కోసం. | Specially for you. | needs native-speaker review |
| src/templates/phrases.js | hook.urgent | ఆలస్యం చేయకండి! | Don't delay! | needs native-speaker review |
| src/templates/phrases.js | intro | {name} మీకు అందిస్తోంది: | {name} brings you: | needs native-speaker review |
| src/templates/phrases.js | audience | {audience} కోసం ప్రత్యేకం. | Specially for {audience}. | needs native-speaker review |
| src/templates/phrases.js | cta.phone | {cta}. ఫోన్: {phone} | {cta}. Phone: {phone} | needs native-speaker review |
| src/templates/phrases.js | onscreen.call | కాల్ చేయండి: {phone} | Call: {phone} | needs native-speaker review |
| src/templates/phrases.js | wa.hello | నమస్కారం! {name} నుండి: {offer}. వివరాలకు కాల్ చేయండి: {phone} | Hello! From {name}: {offer}. For details, call: {phone} | needs native-speaker review |
| src/templates/phrases.js | wa.offer | {offer} — {name}. {cta}. ఫోన్: {phone} | {offer} — {name}. {cta}. Phone: {phone} | needs native-speaker review |
| src/templates/phrases.js | wa.fact | మీకు తెలుసా? {fact}. {name} \| {phone} | Did you know? {fact}. {name} \| {phone} | needs native-speaker review |
| src/templates/phrases.js | wa.audience | {audience} కోసం: {offer}. ఇప్పుడే సంప్రదించండి: {phone} | For {audience}: {offer}. Get in touch now: {phone} | needs native-speaker review |
| src/templates/phrases.js | wa.cta | {name}: {cta}. ఫోన్: {phone} | {name}: {cta}. Phone: {phone} | needs native-speaker review |
| src/templates/phrases.js | caption.more | మరిన్ని వివరాలకు కాల్ చేయండి: {phone} | For more details, call: {phone} | needs native-speaker review |
| src/templates/phrases.js | caption.visit | {name} లో మిమ్మల్ని కలవడానికి ఎదురుచూస్తున్నాం. | We look forward to seeing you at {name}. | needs native-speaker review |
| src/templates/phrases.js | poster.callLabel | కాల్ చేయండి | Call | needs native-speaker review |
| src/templates/phrases.js | poster.draftTag | డ్రాఫ్ట్ | Draft | needs native-speaker review |
| src/templates/phrases.js | shaping.sample | శ్రీ క్షేత్రం స్త్రీ ద్ర్య | (font-shaping test sample with conjunct clusters; not ad copy) | needs native-speaker review |

## 2. Sample and test-fixture briefs

Invented businesses. The Telugu is machine-written sample input.

| File | Key | Telugu text | Intended English meaning | Status |
|------|-----|-------------|--------------------------|--------|
| examples/vennela-tiffins.yaml | business_name_te | వెన్నెల టిఫిన్స్ | Vennela Tiffins | needs native-speaker review |
| examples/vennela-tiffins.yaml | offer_te | ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం | Free filter coffee with every breakfast plate this Sankranti week | needs native-speaker review |
| examples/vennela-tiffins.yaml | audience_te | ఆఫీసుకు వెళ్లేవారు, చుట్టుపక్కల కుటుంబాలు | Office-goers and families in the neighbourhood | needs native-speaker review |
| examples/vennela-tiffins.yaml | call_to_action_te | మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి | Visit us or call to order ahead | needs native-speaker review |
| examples/vennela-tiffins.yaml | facts[0].te | ఉదయం 6:30 నుండి తెరిచి ఉంటాం | Open from 6:30 AM | needs native-speaker review |
| examples/vennela-tiffins.yaml | facts[1].te | ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు | Idli, dosa and pesarattu made fresh every morning | needs native-speaker review |
| examples/vennela-tiffins.yaml | facts[2].te | పార్శిల్ సౌకర్యం ఉంది | Parcel available | needs native-speaker review |
| test/fixtures/harivillu-sarees.yaml | business_name_te | హరివిల్లు శారీస్ | Harivillu Sarees | needs native-speaker review |
| test/fixtures/harivillu-sarees.yaml | offer_te | పొంగల్ కలెక్షన్ - కాటన్ చీరలపై 20% తగ్గింపు, జనవరి 15 వరకు | Pongal collection - 20% off on cotton sarees till 15 January | needs native-speaker review |
| test/fixtures/harivillu-sarees.yaml | audience_te | పండుగకు షాపింగ్ చేసే కుటుంబాలు | Families shopping for the festival | needs native-speaker review |
| test/fixtures/harivillu-sarees.yaml | call_to_action_te | ఈ రోజే మా షాప్‌కు రండి | Visit our shop today | needs native-speaker review |
| test/fixtures/harivillu-sarees.yaml | facts[0].te | 200కు పైగా చేనేత డిజైన్లు | Over 200 handloom designs | needs native-speaker review |

## 3. Other Telugu in source code and tests

Fact-guard claim words, test inputs and form hints. Not ad copy, but listed so nothing is missed.

| File | Key | Telugu text | Intended English meaning | Status |
|------|-----|-------------|--------------------------|--------|
| src/factGuard.js | line 8 | ఫ్రీ | free (English loanword; fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 9 | గ్యారంటీ | guarantee (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 9 | గ్యారెంటీ | guarantee, alternate spelling (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 9 | హామీ | assurance / guarantee (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 9 | వారంటీ | warranty (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 10 | ఉత్తమ | best (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 10 | బెస్ట్ | best (English loanword; fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 10 | అత్యుత్తమ | the very best (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 11 | నంబర్ | number (as in "number 1"; fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 11 | వన్ | one (English loanword) | needs native-speaker review |
| src/factGuard.js | line 11 | నెంబర్ | number, alternate spelling (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 12 | అతి తక్కువ ధర | lowest price (fact-guard claim phrase) | needs native-speaker review |
| src/factGuard.js | line 12 | చవక | cheap (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 13 | డిస్కౌంట్ | discount (English loanword; fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 13 | ఆఫర్ ధర | offer price (fact-guard claim phrase) | needs native-speaker review |
| src/factGuard.js | line 14 | శాతం | percent (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 15 | రూ | Rs. (rupees abbreviation; fact-guard price marker) | needs native-speaker review |
| src/factGuard.js | line 15 | రూపాయ | rupee (stem; fact-guard price marker) | needs native-speaker review |
| src/factGuard.js | line 16 | సర్టిఫైడ్ | certified (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 16 | అవార్డు | award (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 16 | లైసెన్స్ | licence (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 17 | అసలైన | genuine / original (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 17 | ఒరిజినల్ | original (English loanword; fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 18 | పరిమిత | limited (fact-guard scarcity word) | needs native-speaker review |
| src/factGuard.js | line 18 | ఈ రోజు మాత్రమే | today only (fact-guard scarcity phrase) | needs native-speaker review |
| src/factGuard.js | line 18 | చివరి అవకాశం | last chance (fact-guard scarcity phrase) | needs native-speaker review |
| src/factGuard.js | line 19 | వేగవంతమైన | fastest / speedy (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 19 | నిమిషాల్లో | within minutes (fact-guard claim word) | needs native-speaker review |
| src/factGuard.js | line 20 | నయం | cure (fact-guard health-claim word) | needs native-speaker review |
| src/factGuard.js | line 20 | రసాయనాలు లేని | chemical-free (fact-guard health-claim phrase) | needs native-speaker review |
| test/factguard.test.js | line 34 | ౫౦ శాతం | fifty percent, written with Telugu digits (fact-guard test input) | needs native-speaker review |
| test/factguard.test.js | line 53 | ఉచిత కాఫీ | free coffee (fact-guard test input) | needs native-speaker review |
| test/factguard.test.js | line 57 | సరే | okay (fact-guard test input) | needs native-speaker review |
| test/providers.test.js | line 74 | నగరంలోనే బెస్ట్ టిఫిన్ | the best tiffin in the city (test input that the fact guard must reject) | needs native-speaker review |
| test/server.test.js | line 15 | ఉదయం 7కి తెరుస్తాం | we open at 7 in the morning (web-form test input) | needs native-speaker review |

## 4. Generated example outputs

Lines from the committed sample run(s) under examples/. The same lines appear in each run's review/review.csv.

| File | Key | Telugu text | Intended English meaning | Status |
|------|-----|-------------|--------------------------|--------|
| examples/vennela-tiffins/script.md | L001 script.scenes[0].voiceover | మీ కోసం ఒక మంచి వార్త! | Good news for you! | needs native-speaker review |
| examples/vennela-tiffins/script.md | L002 script.scenes[0].onscreen | మీ కోసం ఒక మంచి వార్త! | Good news for you! | needs native-speaker review |
| examples/vennela-tiffins/script.md | L003 script.scenes[1].voiceover | వెన్నెల టిఫిన్స్ మీకు అందిస్తోంది: | Vennela Tiffins brings you: | needs native-speaker review |
| examples/vennela-tiffins/script.md | L004 script.scenes[1].onscreen | వెన్నెల టిఫిన్స్ | Vennela Tiffins | needs native-speaker review |
| examples/vennela-tiffins/script.md | L005 script.scenes[2].voiceover | ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం | Free filter coffee with every breakfast plate this Sankranti week | needs native-speaker review |
| examples/vennela-tiffins/script.md | L006 script.scenes[2].onscreen | ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం | Free filter coffee with every breakfast plate this Sankranti week | needs native-speaker review |
| examples/vennela-tiffins/script.md | L007 script.scenes[3].voiceover | ఉదయం 6:30 నుండి తెరిచి ఉంటాం | Open from 6:30 AM | needs native-speaker review |
| examples/vennela-tiffins/script.md | L008 script.scenes[3].onscreen | ఉదయం 6:30 నుండి తెరిచి ఉంటాం | Open from 6:30 AM | needs native-speaker review |
| examples/vennela-tiffins/script.md | L009 script.scenes[4].voiceover | ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు | Idli, dosa and pesarattu made fresh every morning | needs native-speaker review |
| examples/vennela-tiffins/script.md | L010 script.scenes[4].onscreen | ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు | Idli, dosa and pesarattu made fresh every morning | needs native-speaker review |
| examples/vennela-tiffins/script.md | L011 script.scenes[5].voiceover | పార్శిల్ సౌకర్యం ఉంది | Parcel available | needs native-speaker review |
| examples/vennela-tiffins/script.md | L012 script.scenes[5].onscreen | పార్శిల్ సౌకర్యం ఉంది | Parcel available | needs native-speaker review |
| examples/vennela-tiffins/script.md | L013 script.scenes[6].voiceover | మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి. ఫోన్: +91 90000 00012 | Visit us or call to order ahead. Phone: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/script.md | L014 script.scenes[6].onscreen | కాల్ చేయండి: +91 90000 00012 | Call: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/captions.md | L015 captions.instagram | మీ కోసం ఒక మంచి వార్త!<br>వెన్నెల టిఫిన్స్: ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం<br>• ఉదయం 6:30 నుండి తెరిచి ఉంటాం<br>• ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు<br>• పార్శిల్ సౌకర్యం ఉంది<br>మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి<br>మరిన్ని వివరాలకు కాల్ చేయండి: +91 90000 00012 | Good news for you!<br>Vennela Tiffins: Free filter coffee with every breakfast plate this Sankranti week<br>• Open from 6:30 AM<br>• Idli, dosa and pesarattu made fresh every morning<br>• Parcel available<br>Visit us or call to order ahead<br>For more details, call: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/captions.md | L016 captions.facebook | మీ కోసం ఒక మంచి వార్త!<br>వెన్నెల టిఫిన్స్ మీకు అందిస్తోంది:<br>ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం<br>ఉదయం 6:30 నుండి తెరిచి ఉంటాం. ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు. పార్శిల్ సౌకర్యం ఉంది<br>ఆఫీసుకు వెళ్లేవారు, చుట్టుపక్కల కుటుంబాలు కోసం ప్రత్యేకం.<br>మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి<br>వెన్నెల టిఫిన్స్ లో మిమ్మల్ని కలవడానికి ఎదురుచూస్తున్నాం.<br>మరిన్ని వివరాలకు కాల్ చేయండి: +91 90000 00012 | Good news for you!<br>Vennela Tiffins brings you:<br>Free filter coffee with every breakfast plate this Sankranti week<br>Open from 6:30 AM. Idli, dosa and pesarattu made fresh every morning. Parcel available<br>Specially for Office-goers and families in the neighbourhood.<br>Visit us or call to order ahead<br>We look forward to seeing you at Vennela Tiffins.<br>For more details, call: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/whatsapp.md | L017 whatsapp[0] | నమస్కారం! వెన్నెల టిఫిన్స్ నుండి: ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం. వివరాలకు కాల్ చేయండి: +91 90000 00012 | Hello! From Vennela Tiffins: Free filter coffee with every breakfast plate this Sankranti week. For details, call: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/whatsapp.md | L018 whatsapp[1] | ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం — వెన్నెల టిఫిన్స్. మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి. ఫోన్: +91 90000 00012 | Free filter coffee with every breakfast plate this Sankranti week — Vennela Tiffins. Visit us or call to order ahead. Phone: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/whatsapp.md | L019 whatsapp[2] | మీకు తెలుసా? ఉదయం 6:30 నుండి తెరిచి ఉంటాం. వెన్నెల టిఫిన్స్ \| +91 90000 00012 | Did you know? Open from 6:30 AM. Vennela Tiffins \| +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/whatsapp.md | L020 whatsapp[3] | ఆఫీసుకు వెళ్లేవారు, చుట్టుపక్కల కుటుంబాలు కోసం: ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం. ఇప్పుడే సంప్రదించండి: +91 90000 00012 | For Office-goers and families in the neighbourhood: Free filter coffee with every breakfast plate this Sankranti week. Get in touch now: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/whatsapp.md | L021 whatsapp[4] | వెన్నెల టిఫిన్స్: మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి. ఫోన్: +91 90000 00012 | Vennela Tiffins: Visit us or call to order ahead. Phone: +91 90000 00012 | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L022 poster.name | వెన్నెల టిఫిన్స్ | Vennela Tiffins | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L023 poster.headline | ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం | Free filter coffee with every breakfast plate this Sankranti week | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L024 poster.facts[0] | ఉదయం 6:30 నుండి తెరిచి ఉంటాం | Open from 6:30 AM | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L025 poster.facts[1] | ప్రతి ఉదయం తాజాగా ఇడ్లీ, దోశ, పెసరట్టు | Idli, dosa and pesarattu made fresh every morning | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L026 poster.facts[2] | పార్శిల్ సౌకర్యం ఉంది | Parcel available | needs native-speaker review |
| examples/vennela-tiffins/posters/* | L027 poster.cta | మా దగ్గరకు రండి లేదా ముందే ఆర్డర్ చేయడానికి కాల్ చేయండి | Visit us or call to order ahead | needs native-speaker review |
