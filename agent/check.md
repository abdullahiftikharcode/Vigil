pass

providers used: ['gemini', 'groq']; 136s
manuals: Wilo-Vertical-Turbine-IOM.pdf (55 pages)

### [en] The motor is overheating and the bearings are noisy. What should I check?
result: ok
provider: gemini
answer: To address the overheating motor and noisy bearings, always lockout power first. Check the driver lubricant and follow manufacturer directions (p. 38). Also check for bearing damage due to improper lubrication, which causes abnormal temperature rise (p. 51).
steps:
  1. Lockout power to the driver before performing any maintenance (p. 5, 38).
  2. Check driver lubricant and follow directions from the manufacturer (p. 38).
  3. Ensure the lubricant is clean and the proper amount is used (p. 51).
  4. Check for bearing damage due to improper lubrication, indicated by abnormal temperature rise or a stiff, cracked grease appearance (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.5, Wilo-Vertical-Turbine-IOM.pdf p.38, Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: This machine is at risk because vibration is up 40% compared to its 24-hour average and there have been 3 error4 events in the last 48 hours.
suggested_work_order: True

### [en] Why is there excessive vibration and how do I fix it?
result: ok
provider: gemini
answer: Excessive vibration in comp2 is likely caused by bearing damage, electrical issues, or source vibration as indicated by recent error events. Check for false brinelling or bearing defects by reviewing the manual (p. 50).
steps:
  1. Switch off and isolate power (lockout/tagout) before starting any work.
  2. Correct the source of vibration affecting the stationary bearing (p. 50).
  3. Turn over the drive shaft periodically to re-lubricate bearing surfaces if the unit is out of service (p. 50).
citations: Wilo-Vertical-Turbine-IOM.pdf p.50
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Vibration is up 40% compared to the 24-hour average and there have been 3 error4 events in the last 48 hours on comp2.
suggested_work_order: True

### [roman_ur] motor bohat garam ho rahi hai aur awaaz aa rahi hai
result: ok
provider: groq
answer: Motor ka garam hona aur awaaz bearing ya lubrication ki kami ki nishani ho sakti hai (p. 51). Wiring aur rotor windings ko check karein ke sab theek hain (p. 51). Motor ki rotation sahi hai ya nahi, isko bhi confirm karein (p. 5).
steps:
  1. Lockout/Tagout: power switch off kar ke isolate karein.
  2. Motor ki rotation direction sahi hai ya nahi, verify karein (p. 5).
  3. Bearing ka temperature check karein aur lubrication ki halat dekhein (p. 51).
  4. Wiring, insulation aur rotor windings ko inspect karein (p. 51).
  5. Motor ko chhota run de kar dekhein ke awaaz kam hoti hai ya nahi.
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.5
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Sensor se pata chal raha hai ke vibration 40% barh gaya hai aur pichlay 48 ghante mein 3 error4 events hue hain, jo bearing ki kharabi ka ishara hain.
suggested_work_order: True

### [roman_ur] bearing mein shor hai aur machine hil rahi hai, kya karun?
result: ok
provider: gemini
answer: Bearing mein shor aur machine ka hilna (vibration) improper mounting ya excessive thrust loads ki wajah se ho sakta hai (p. 50). Power isolate karke bearing aur alignment check karein (p. 50).
steps:
  1. Lockout/tagout: Switch off and isolate power completely before touching any equipment.
  2. Follow correct mounting procedures for bearings to prevent improper mounting or excessive thrust loads (p. 50).
  3. Check all parts for proper fit and alignment, as misalignment causes fracture of ball retainer or wide ball path (p. 50).
  4. Inspect for bearing damage due to improper lubrication, identified by abnormal temperature or stiff cracked grease (p. 51).
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.50, Wilo-Vertical-Turbine-IOM.pdf p.50
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: Machine khatray mein hai kyunki iski vibration 24-hour average se 40% zyada hai aur pichle 48 ghanton mein 3 error4 events aaye hain.
suggested_work_order: True

### [ur] موٹر سے بہت شور آ رہا ہے
result: ok
provider: gemini
answer: موٹر سے شور زیادہ آنے اور وائبریشن بڑھنے کی وجہ سے بیئرنگ ڈیمیج ہو سکتا ہے، اس لیے وائرنگ اور روٹر وائنڈنگ چیک کریں (p. 51)۔ مکینیکل حصوں کو ہینڈل کرتے وقت احتیاط برتیں تا کہ غلط سیدھ (misalignment) سے بچا جا سکے (p. 12)۔
steps:
  1. سب سے پہلے پاور بند کریں اور لاک آؤٹ/ٹیگ آؤٹ (Lockout/Tagout) کریں۔
  2. بیئرنگ کا معائنہ کریں کہ آیا وہ خراب یا چکنائی سے محروم تو نہیں (p. 51)۔
  3. وائرنگ، انسولیشن اور روٹر وائنڈنگ چیک کریں کہ وہ درست ہیں (p. 51)۔
  4. شافٹ اور دیگر پرزوں کی درست سیدھ اور ہینڈلنگ کو یقینی بنائیں (p. 12)۔
citations: Wilo-Vertical-Turbine-IOM.pdf p.51, Wilo-Vertical-Turbine-IOM.pdf p.12
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: مشین کا رسک لیول ریڈ ہے کیونکہ وائبریشن 24 گھنٹے کی اوسط سے 40 فیصد زیادہ ہے اور پچھلے 48 گھنٹوں میں 3 بار error4 آ چکا ہے۔
suggested_work_order: True

### [ur] مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب لگتی ہے
result: ok
provider: gemini
answer: مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب لگتی ہے، جو کہ غلط لبریکیشن کی وجہ سے ہو سکتی ہے (p. 51)। بیئرنگ کے نقصان کی نشانیوں میں درجہ حرارت کا غیر معمولی بڑھنا شامل ہے (p. 51)۔ براہ کرم دیے گئے حفاظتی اور جانچ پڑتال کے اقدامات پر عمل کریں۔
steps:
  1. سب سے پہلے پاور بند کریں اور آئسولیٹ کریں (Lockout/Tagout)۔
  2. بیئرنگ کے لبریکیشن کی جانچ کریں کہ آیا گریس سخت یا ٹوٹی ہوئی تو نہیں ہے (p. 51)۔
  3. یقینی بنائیں کہ لبرکنٹ صاف ہے اور مناسب مقدار میں استعمال کیا گیا ہے (p. 51)۔
  4. بیئرنگ ریسز پر بھورے یا نیلے رنگ کی تبدیلی (discoloration) کو چیک کریں (p. 51)۔
  5. مستحکم لیول آئلر (constant level oiler) کی جانچ کریں کہ وہ ٹھیک سے کام کر رہا ہے یا نہیں (p. 51)۔
citations: Wilo-Vertical-Turbine-IOM.pdf p.51
history_matches: [{'datetime': '2015-11-20T08:00:00', 'kind': 'maint', 'detail': 'comp2 replaced'}, {'datetime': '2015-11-28T14:00:00', 'kind': 'error', 'detail': 'error4'}, {'datetime': '2015-11-30T02:00:00', 'kind': 'error', 'detail': 'error4'}]
explanation: وائبریشن میں 24 گھنٹے کی اوسط کے مقابلے میں 40 فیصد اضافہ ہوا ہے اور پچھلے 48 گھنٹوں میں 3 بار error4 کے واقعات پیش آئے ہیں، اس لیے مشین کو شدید خطرہ ہے۔
suggested_work_order: True

### make_work_order_steps
result: ok
  1. Switch off and isolate power for lockout/tagout before any work on electrical or rotating equipment.
  2. Check all wiring, insulation, and rotor windings to be sure that they are sound, and all connections are properly made.
  3. Examine for bearing damage due to improper lubrication or electric arcing.
  4. Check the constant level oiler is installed and operating properly, and ensure proper amount of clean lubricant is used.
  5. Examine the vessel and be sure it has been completely cleared of all trash and debris.
citations: p.51, p.51, p.20
