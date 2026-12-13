pass

providers used: ['gemini', 'groq']; 54s
manuals: Wilo-Vertical-Turbine-IOM.pdf (55 pages)

### [en] The motor is overheating and the bearings are noisy. What should I check?
result: ok
provider: gemini
answer: To address motor overheating and noisy bearings, always lockout power first. Check driver lubricant and follow manufacturer directions (p. 38). Also check for bearing damage due to improper lubrication, which is identified by abnormal bearing temperature rise or stiff cracked grease (p. 51).
steps:
  1. Lockout power to the driver before performing pump maintenance and leave the power circuit open to the starter panel (p. 5, 38).
  2. Check driver lubricant and follow directions from manufacturer (p. 38).
  3. Ensure the lubricant is clean and proper amount of lubricant is used (p. 51).
  4. Check for abnormal bearing temperature rise or stiff cracked grease indicating bearing damage (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.38, Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: This machine is at risk because vibration is up 40% compared with its 24-hour average and there have been 3 error4 events in the last 48 hours.
suggested_work_order: True

### [en] Why is there excessive vibration and how do I fix it?
result: ok
provider: gemini
answer: Excessive vibration in comp2 is likely caused by bearing damage, such as electric arcing (p. 51) or false brinelling from vibration in a stationary bearing (p. 50). Review the manual's troubleshooting steps for bearing damage and check for electrical or mechanical sources.
steps:
  1. Switch off and isolate power (lockout/tagout) before any work on electrical or rotating equipment.
  2. Check all wiring, insulation, and rotor windings to ensure they are sound and connections are properly made (p. 51).
  3. Where current shunting cannot be corrected, incorporate a shunt in the form of a slip ring assembly (p. 51).
  4. For belt-driven units, eliminate static charges by proper grounding or use less generative belt material (p. 51).
  5. Correct the source of vibration if false brinelling is identified (p. 50).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.50
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Machine ID 4 is at high risk with a failure probability of 0.82 because vibration is up 40% compared to its 24-hour average and error4 events occurred three times in the last 48 hours, pointing to comp2.
suggested_work_order: True

### [roman_ur] motor bohat garam ho rahi hai aur awaaz aa rahi hai
result: ok
provider: groq
answer: Motor ki overheating aur awaz ke liye pehle lockout/tagout karein. Wiring, insulation aur rotor windings ko check karein (p. 51). Bearing ki temperature aur lubrication ko inspect karein, agar grease stiff ya discolor ho to replace ya lubricate karein (p. 51).
steps:
  1. Lockout/Tagout: power switch off kar ke isolate karein.
  2. Motor ki wiring, insulation aur rotor windings ko visually inspect karein aur tight connections ensure karein.
  3. Bearing ka temperature check karein; agar abnormal rise ho to bearing ko nikal kar clean lubricant se dubara grease karein.
  4. Motor ke vibration level ko monitor karein; agar high ho to alignment ya bearing issue investigate karein.
  5. Agar bearing ya wiring me fault milay to damaged parts ko replace ya repair karein.
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.5
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Vibration 40% barh gayi hai aur pichlay 48 ghantay mein 3 error4 events hue hain, is se motor garam aur awaz kar raha hai.
suggested_work_order: True

### [roman_ur] bearing mein shor hai aur machine hil rahi hai, kya karun?
result: ok
provider: gemini
answer: Machine ki vibration 40% barh gai hai aur bearing damage lubrication ki kharabi ya improper lubrication ki wajah se ho sakta hai (p. 51). Isay check karne ke liye manual ke mutabiq bearing temperature rise, stiff cracked grease ya races ka brown/bluish rang check karein (p. 51).
steps:
  1. Lockout/tagout karein: Sab se pehle main breaker ya pump disconnect switch se power off aur isolate karein.
  2. Ensure karein ke lubricant clean ho aur proper amount mein istemal kiya gaya ho (p. 51).
  3. Bearing temperature rise, stiff ya cracked grease aur races ka brown ya bluish rang check karein (p. 51).
  4. Constant level oiler ko check karein ke woh theek se installed aur operating hai ya nahi (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Machine risk data ke mutabiq iski vibration 24-hour average se 40% up hai aur pichle 48 ghanton mein 3 error4 events aye hain, jiss ki wajah se comp2 component failure ke high risk par hai.
suggested_work_order: True

### [ur] موٹر سے بہت شور آ رہا ہے
result: ok
provider: groq
answer: موٹر کے شور کا سبب عام طور پر خراب بئیرنگ یا ناقص لبریکنٹ ہے۔ (p. 51) کے مطابق بئیرنگ کی جانچ کریں اور اگر گریس خراب یا کم ہو تو اسے تبدیل یا دوبارہ لُبرکیٹ کریں۔ ساتھ ہی روٹر وائنڈنگ اور کنکشنز کی بھی جانچ کریں۔ اگر شافٹ کی سمت غلط ہے تو اسے درست کریں۔
steps:
  1. پاور کو بند کریں اور لاک آؤٹ/ٹیگ آؤٹ کریں۔
  2. موٹر کو ڈسکنیکٹ کریں اور بئیرنگ کی ظاہری حالت، گریس اور درجہ حرارت دیکھیں۔
  3. بئیرنگ کو صاف کریں یا خراب ہو تو تبدیل کریں اور مناسب گریس لگائیں۔
  4. روٹر وائنڈنگ اور تمام وائرنگ کے کنکشن چیک کریں۔
  5. ڈرائیور شافٹ کی سمت چیک کریں کہ کاؤنٹر کلاک وائز ہے (p. 36)۔
  6. تمام چیزیں دوبارہ جوڑیں، پاور بحال کریں اور موٹر کو چلائیں، شور کی جانچ کریں۔
citations: Wilo-Vertical-Turbine-IOM.pdf p.36, Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: کمپونینٹ کی کمپن 40٪ بڑھ گئی ہے اور پچھلے 48 گھنٹوں میں تین error4 واقعات ہوئے ہیں، اس لیے مشین خطرے میں ہے۔
suggested_work_order: True

### [ur] مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب لگتی ہے
result: ok
provider: gemini
answer: مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب ہونے کی وجہ غلط ماؤنٹنگ یا ضرورت سے زیادہ تھرسٹ لوڈ ہو سکتی ہے (p. 50)۔ خراب ہینڈلنگ یا گرنے کی وجہ سے بھی مس الائنمنٹ اور خرابی پیدا ہو سکتی ہے (p. 12)۔
steps:
  1. پاور کو آف کریں اور لاک آؤٹ / ٹیگ آؤٹ کریں
  2. بیئرنگ کی ماؤنٹنگ اور الائنمنٹ کو چیک کریں (p. 50)
  3. بیئرنگ اور شافٹ کو احتیاط سے چیک کریں تاکہ کوئی نقائص یا بینڈ نہ ہو (p. 50)
  4. کارخانہ دار کی ہدایات کے مطابق تمام حصوں کو سنبھالیں اور انسٹال کریں (p. 12)
citations: Wilo-Vertical-Turbine-IOM.pdf p.50, Wilo-Vertical-Turbine-IOM.pdf p.12
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: وائبریشن 24 گھنٹے کی اوسط سے 40 فیصد زیادہ ہے اور پچھلے 48 گھنٹوں میں 3 بار error4 آ چکا ہے، جس سے comp2 کی خرابی کا خطرہ 82 فیصد ہے۔
suggested_work_order: True

### make_work_order_steps
result: ok
  1. Switch off and isolate power for lockout/tagout before any work on electrical or rotating equipment.
  2. Check all wiring, insulation, and rotor windings to be sure that they are sound, and all connections are properly made (page 51).
  3. Check for bearing damage due to improper lubrication, identified by abnormal temperature rise, stiff cracked grease, or brown/bluish discoloration (page 51).
  4. Ensure lubricant is clean and the proper amount is used (page 51).
  5. Check for bearing damage caused by electric arcing identified as electro-etching, pitting, or cratering (page 51).
citations: p.51, p.51
